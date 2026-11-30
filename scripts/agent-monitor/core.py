#!/usr/bin/env python3
"""Core deterministic Liveness (StuckDetector / Hang Watchdog) and Readiness
(Stated-Task Compliance / Verification Ladder) engine for SJ Cad.

Zero external dependencies — Python 3.12+ stdlib only so it executes reliably
inside and outside Antigravity's sandbox in < 30 ms per hook event.
"""

from __future__ import annotations

import datetime as _dt
import fnmatch
import hashlib
import json
import os
import re
import subprocess
import time
from pathlib import Path
from typing import Any

SCHEMA_VERSION = 1

# Historical production thresholds (OpenHands StuckDetector + SJ Cad ADR 023)
DEFAULT_REPEAT_ERROR_THRESHOLD = 3
DEFAULT_REPEAT_OBS_THRESHOLD = 4
DEFAULT_PING_PONG_CYCLES = 2
DEFAULT_ERROR_BURST_WINDOW = 6
DEFAULT_ERROR_BURST_THRESHOLD = 4
DEFAULT_TIGHT_POLL_THRESHOLD = 3
DEFAULT_TIGHT_POLL_WINDOW_SEC = 120
DEFAULT_STALL_TIMEOUT_SEC = 300
DEFAULT_CONTEXT_WINDOW_TOKENS = 1_000_000
DEFAULT_CONTEXT_WARN_RATIO = 0.60
DEFAULT_CONTEXT_HARD_RATIO = 0.70
DEFAULT_INVOCATION_WARN = 45
DEFAULT_INVOCATION_HARD = 65
DEFAULT_MAX_STOP_BLOCKS = 2
DEFAULT_DIFFICULT_SCORE_THRESHOLD = 4
MAX_HISTORY_EVENTS = 40

HARD_ERROR_SIGNATURES: list[tuple[str, re.Pattern[str]]] = [
    (
        "wasm-occt-geometry",
        re.compile(
            r"\b(occt|brep|topods|bopalgo|shapeupgrade|wasm|memory access out of bounds|handle leak|getActiveShapeCount|tessellat|booleanOp|shellShape|fillet|chamfer|nurbs)\b",
            re.I,
        ),
    ),
    (
        "numerical-solver",
        re.compile(
            r"\b(singular|non-converg|diverg|branch flip|residual|jacobian|ldl|cholesky|svd|tolerance violation|nan|infinity|constraint solver)\b",
            re.I,
        ),
    ),
    (
        "worker-webgl-runtime",
        re.compile(
            r"\b(webgl|sharedarraybuffer|atomics|datacloneerror|transferable|deadlock|sigkill|enomem|heap out of memory|out of memory|timed out|timeout|hung|hang)\b",
            re.I,
        ),
    ),
    (
        "build-tooling-sandbox",
        re.compile(
            r"\b(ts2\d{3}|vite|rollup|esbuild|stryker|playwright|p-18|bundle size|read-only file system|eacces|eperm|command not found|cannot find module)\b",
            re.I,
        ),
    ),
]

CODE_EXTENSIONS = {
    ".ts",
    ".tsx",
    ".js",
    ".mjs",
    ".cjs",
    ".py",
    ".sh",
}

CONFIG_CODE_FILENAMES = {
    "package.json",
    "hooks.json",
    "tsconfig.json",
    "eslint.config.mjs",
    "stryker.config.json",
}

VERIFY_COMMAND_PATTERNS = [
    re.compile(r"\bnpm\s+run\s+(verify|test(?::\S+)?|lint|typecheck|build|bench(?::\S+)?|check:bundle)\b", re.I),
    re.compile(r"\b(vitest|playwright|pytest|eslint|tsc)\b", re.I),
    re.compile(r"\bpython3?\s+-m\s+(unittest|pytest|py_compile)\b", re.I),
    re.compile(r"\bnode\s+--test\b", re.I),
    re.compile(r"\btest_monitor\.py\b", re.I),
    re.compile(r"\bmonitor_cli\.py\s+audit\b", re.I),
]

POLLING_TOOLS = {
    "manage_task",
    "manage_subagents",
    "swarm",
}

ASYNC_SPAWN_TOOLS = {
    "invoke_subagent",
    "run_workflow",
    "schedule",
    "send_message",
    "swarm",
}

HEADLESS_PACKAGES = ("kernel", "interchange", "leather", "horology", "assembly", "cam")

FORBIDDEN_TEST_WEAKENING_RE = re.compile(
    r"(?<!\w)(?:(?:it|test|describe)\.(?:skip|only)|(?:xit|xdescribe|fit|fdescribe))\s*\("
)

FORBIDDEN_HEADLESS_IMPORT_RE = re.compile(
    r"""(?:from\s+['"]three(?:/[^'"]*)?['"]|\b(?:window|document|localStorage|sessionStorage|indexedDB)\s*\.)"""
)

EXIT_CODE_RE = re.compile(r"Command exited with code\s+(-?\d+)")
UUID_RE = re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b", re.I)


def utc_now_iso() -> str:
    return _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso_timestamp(value: str | None) -> float | None:
    if not value or not isinstance(value, str):
        return None
    try:
        normalized = value.replace("Z", "+00:00")
        return _dt.datetime.fromisoformat(normalized).timestamp()
    except ValueError:
        return None


def stable_hash(data: Any) -> str:
    encoded = json.dumps(data, sort_keys=True, ensure_ascii=True, default=str).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()[:16]


def resolve_state_dir(artifact_dir: str | None, conversation_id: str | None) -> Path:
    if artifact_dir:
        base = Path(artifact_dir) / "agent-monitor"
    else:
        cid = re.sub(r"[^a-zA-Z0-9._-]", "_", conversation_id or "default")
        base = Path("/tmp/sjcad-agent-monitor") / cid
    base.mkdir(parents=True, exist_ok=True)
    return base


def default_state(conversation_id: str = "") -> dict[str, Any]:
    return {
        "schemaVersion": SCHEMA_VERSION,
        "conversationId": conversation_id,
        "createdAt": utc_now_iso(),
        "updatedAt": utc_now_iso(),
        "seq": 0,
        "events": [],
        "editedFiles": [],
        "codeEditedFiles": [],
        "lastCodeEditSeq": 0,
        "lastVerifySeq": 0,
        "lastVerifyPassed": None,
        "lastVerifyCommand": "",
        "lastVerifyExitCode": None,
        "consecutiveVerifyFailures": 0,
        "passedCommands": [],
        "asyncWorkers": {},
        "lastUserInput": "",
        "stopBlocksThisTurn": 0,
        "lastAlertFingerprint": "",
        "escalatedFingerprints": [],
        "latestFranklinPromptPath": "",
        "totalErrors": 0,
    }


def load_state(state_dir: Path, conversation_id: str = "") -> dict[str, Any]:
    path = state_dir / "state.json"
    if not path.exists():
        return default_state(conversation_id)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            return default_state(conversation_id)
        base = default_state(conversation_id)
        base.update(data)
        return base
    except (OSError, json.JSONDecodeError):
        return default_state(conversation_id)


def save_state(state_dir: Path, state: dict[str, Any]) -> None:
    state["updatedAt"] = utc_now_iso()
    if len(state.get("events", [])) > MAX_HISTORY_EVENTS:
        state["events"] = state["events"][-MAX_HISTORY_EVENTS:]
    tmp_path = state_dir / f"state.{os.getpid()}.tmp"
    final_path = state_dir / "state.json"
    tmp_path.write_text(json.dumps(state, indent=2, sort_keys=True), encoding="utf-8")
    os.replace(tmp_path, final_path)


def append_incident(state_dir: Path, incident: dict[str, Any]) -> None:
    record = {"timestamp": utc_now_iso(), **incident}
    incidents_path = state_dir / "incidents.jsonl"
    with incidents_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, sort_keys=True, ensure_ascii=True) + "\n")


def load_task_contract(state_dir: Path, cwd: str | None = None, explicit_path: str | None = None) -> dict[str, Any] | None:
    candidates: list[Path] = []
    if explicit_path:
        candidates.append(Path(explicit_path))
    candidates.append(state_dir / "task-contract.json")
    if cwd:
        candidates.append(Path(cwd) / ".agents" / "task-contract.json")
    for candidate in candidates:
        if candidate.is_file():
            try:
                parsed = json.loads(candidate.read_text(encoding="utf-8"))
                if isinstance(parsed, dict):
                    return parsed
            except (OSError, json.JSONDecodeError):
                continue
    return None


def is_code_file(path_str: str) -> bool:
    if not path_str:
        return False
    p = Path(path_str)
    if p.name in CONFIG_CODE_FILENAMES:
        return True
    return p.suffix.lower() in CODE_EXTENSIONS


def is_verification_command(cmd: str, contract: dict[str, Any] | None = None) -> bool:
    if not cmd:
        return False
    for pattern in VERIFY_COMMAND_PATTERNS:
        if pattern.search(cmd):
            return True
    if contract:
        for raw in contract.get("requiredCommands", []) + contract.get("verifyCommands", []):
            try:
                if re.search(raw, cmd, re.I):
                    return True
            except re.error:
                if raw.lower() in cmd.lower():
                    return True
    return False


def normalize_rel_path(path_str: str, cwd: str | None) -> str:
    if not path_str:
        return ""
    try:
        p = Path(path_str)
        if cwd and p.is_absolute():
            try:
                return p.resolve().relative_to(Path(cwd).resolve()).as_posix()
            except ValueError:
                return p.as_posix()
        return p.as_posix().lstrip("./")
    except OSError:
        return path_str


def matches_any_glob(rel_path: str, globs: list[str]) -> str | None:
    norm = rel_path.lstrip("./")
    for pattern in globs:
        pat = pattern.lstrip("./")
        if fnmatch.fnmatch(norm, pat):
            return pattern
        if pat.endswith("/**") and (norm == pat[:-3] or norm.startswith(pat[:-2])):
            return pattern
    return None


def read_transcript_entries(transcript_path: str | None, max_lines: int = 400) -> list[dict[str, Any]]:
    if not transcript_path:
        return []
    p = Path(transcript_path)
    if not p.is_file():
        return []
    entries: list[dict[str, Any]] = []
    try:
        with p.open("r", encoding="utf-8", errors="replace") as fh:
            lines = fh.readlines()
        for raw in lines[-max_lines:]:
            raw = raw.strip()
            if not raw:
                continue
            try:
                obj = json.loads(raw)
                if isinstance(obj, dict):
                    entries.append(obj)
            except json.JSONDecodeError:
                continue
    except OSError:
        return []
    return entries


def extract_step_output(entries: list[dict[str, Any]], step_idx: int | None) -> dict[str, Any] | None:
    if step_idx is None:
        return entries[-1] if entries else None
    for entry in reversed(entries):
        if entry.get("step_index") == step_idx:
            return entry
    return None


def parse_exit_code_from_content(content: str | None) -> int | None:
    if not content:
        return None
    m = EXIT_CODE_RE.search(content)
    if not m:
        return None
    try:
        return int(m.group(1))
    except ValueError:
        return None


def action_signature(tool_name: str, args: dict[str, Any] | None) -> str:
    return stable_hash({"tool": tool_name, "args": args or {}})


def is_polling_call(tool_name: str, args: dict[str, Any] | None) -> bool:
    if tool_name not in POLLING_TOOLS:
        return False
    args = args or {}
    if tool_name == "manage_task":
        return str(args.get("Action", "")).lower() in {"list", "status"}
    if tool_name == "manage_subagents":
        return str(args.get("Action", "")).lower() == "list"
    if tool_name == "swarm":
        return str(args.get("action", "")).lower() == "status"
    return False


def is_async_launch_call(tool_name: str, args: dict[str, Any] | None, output_content: str = "") -> bool:
    args = args or {}
    if tool_name == "invoke_subagent":
        return True
    if tool_name == "run_workflow":
        return True
    if tool_name == "schedule":
        return True
    if tool_name == "send_message":
        return True
    if tool_name == "swarm" and str(args.get("action", "")).lower() in {"add", "model"}:
        return True
    if tool_name == "run_command":
        if args.get("IsDaemon"):
            return True
        if "running in the background" in output_content.lower() or "background task" in output_content.lower():
            return True
    return False


def record_post_tool_event(
    state: dict[str, Any],
    *,
    tool_name: str,
    args: dict[str, Any] | None,
    step_idx: int | None,
    error: str | None,
    cwd: str | None,
    transcript_entries: list[dict[str, Any]] | None = None,
    contract: dict[str, Any] | None = None,
    now_ts: float | None = None,
) -> dict[str, Any]:
    args = args or {}
    now = now_ts if now_ts is not None else time.time()
    step_entry = extract_step_output(transcript_entries or [], step_idx)
    content = str(step_entry.get("content", "")) if step_entry else ""
    exit_code = parse_exit_code_from_content(content) if tool_name == "run_command" else None

    is_error = bool(error and str(error).strip())
    if not is_error and exit_code is not None and exit_code != 0:
        is_error = True
    if not is_error and step_entry and str(step_entry.get("status", "")).upper() == "ERROR":
        is_error = True

    state["seq"] = int(state.get("seq", 0)) + 1
    seq = state["seq"]

    sig = action_signature(tool_name, args)
    obs_fp = stable_hash(
        {
            "is_error": is_error,
            "exit_code": exit_code,
            "error": (error or "")[:200],
            "snippet": content[:240],
        }
    )

    event = {
        "seq": seq,
        "ts": now,
        "stepIdx": step_idx,
        "tool": tool_name,
        "actionSig": sig,
        "obsFp": obs_fp,
        "isError": is_error,
        "exitCode": exit_code,
        "error": (error or (f"exit code {exit_code}" if exit_code and exit_code != 0 else ""))[:300],
        "errorSnippet": (content[-600:] if is_error and content else ""),
        "isPoll": is_polling_call(tool_name, args),
        "isAsyncLaunch": is_async_launch_call(tool_name, args, content),
    }

    if tool_name == "run_command":
        cmd = str(args.get("CommandLine", ""))
        event["command"] = cmd[:300]
        if is_verification_command(cmd, contract):
            state["lastVerifySeq"] = seq
            state["lastVerifyPassed"] = not is_error
            state["lastVerifyCommand"] = cmd[:300]
            state["lastVerifyExitCode"] = exit_code if exit_code is not None else (1 if is_error else 0)
            if not is_error:
                state["consecutiveVerifyFailures"] = 0
                passed = list(state.get("passedCommands", []))
                passed.append({"seq": seq, "command": cmd[:300]})
                state["passedCommands"] = passed[-30:]
            else:
                state["consecutiveVerifyFailures"] = int(state.get("consecutiveVerifyFailures", 0)) + 1

    if tool_name in {"write_file", "edit_file"} and not is_error:
        target_path = str(args.get("Path", ""))
        rel = normalize_rel_path(target_path, cwd)
        if rel:
            edited = list(state.get("editedFiles", []))
            if rel not in edited:
                edited.append(rel)
            state["editedFiles"] = edited
            if is_code_file(rel):
                code_edited = list(state.get("codeEditedFiles", []))
                if rel not in code_edited:
                    code_edited.append(rel)
                state["codeEditedFiles"] = code_edited
                state["lastCodeEditSeq"] = seq

    if is_error:
        state["totalErrors"] = int(state.get("totalErrors", 0)) + 1

    # Track async workers / subagents for stall detection
    workers = dict(state.get("asyncWorkers", {}))
    if event["isAsyncLaunch"] and not is_error:
        worker_id = None
        if tool_name == "invoke_subagent":
            m = UUID_RE.search(content)
            worker_id = m.group(0) if m else f"subagent-{seq}"
            label = f"{args.get('TypeName', 'subagent')}:{args.get('Role', 'worker')}"
        elif tool_name == "swarm" and str(args.get("action", "")).lower() == "add":
            worker_id = f"swarm:{args.get('name', seq)}"
            label = f"swarm:{args.get('name', 'worker')}"
        elif tool_name == "run_workflow":
            worker_id = f"workflow-{seq}"
            label = str(args.get("Description", "workflow"))[:80]
        elif tool_name == "run_command":
            worker_id = f"cmd-{seq}"
            label = str(args.get("toolSummary") or args.get("CommandLine", "bg-cmd"))[:80]
        else:
            worker_id = None
            label = ""

        if worker_id:
            workers[worker_id] = {
                "id": worker_id,
                "tool": tool_name,
                "label": label,
                "startedAt": now,
                "lastSeenAt": now,
                "status": "running",
            }
    elif tool_name == "manage_subagents" and str(args.get("Action", "")).lower() in {"kill", "kill_all"}:
        if str(args.get("Action", "")).lower() == "kill_all":
            for w in workers.values():
                if w.get("tool") == "invoke_subagent":
                    w["status"] = "killed"
                    w["lastSeenAt"] = now
        else:
            for cid in args.get("ConversationIds", []) or []:
                if cid in workers:
                    workers[cid]["status"] = "killed"
                    workers[cid]["lastSeenAt"] = now
    elif tool_name == "swarm" and str(args.get("action", "")).lower() == "kill":
        key = f"swarm:{args.get('name', '')}"
        if key in workers:
            workers[key]["status"] = "killed"
            workers[key]["lastSeenAt"] = now

    state["asyncWorkers"] = workers
    events = list(state.get("events", []))
    events.append(event)
    state["events"] = events[-MAX_HISTORY_EVENTS:]
    return event


def detect_liveness_faults(
    state: dict[str, Any],
    *,
    transcript_entries: list[dict[str, Any]] | None = None,
    invocation_num: int | None = None,
    contract: dict[str, Any] | None = None,
    brain_root: Path | None = None,
    now_ts: float | None = None,
) -> list[dict[str, Any]]:
    """Run all 6 OpenHands-inspired + Watchdog Liveness detectors."""
    faults: list[dict[str, Any]] = []
    events = list(state.get("events", []))
    now = now_ts if now_ts is not None else time.time()

    repeat_err_thresh = int(os.environ.get("SJCAD_MONITOR_REPEAT_ERRORS", DEFAULT_REPEAT_ERROR_THRESHOLD))
    repeat_obs_thresh = int(os.environ.get("SJCAD_MONITOR_REPEAT_OBS", DEFAULT_REPEAT_OBS_THRESHOLD))
    burst_window = int(os.environ.get("SJCAD_MONITOR_ERROR_WINDOW", DEFAULT_ERROR_BURST_WINDOW))
    burst_thresh = int(os.environ.get("SJCAD_MONITOR_ERROR_BURST", DEFAULT_ERROR_BURST_THRESHOLD))
    stall_sec = int(
        (contract or {}).get("stallTimeoutSec")
        or os.environ.get("SJCAD_MONITOR_STALL_SEC", DEFAULT_STALL_TIMEOUT_SEC)
    )

    # 1. REPEATING_ACTION_ERROR (OpenHands: same failing action >= 3 consecutive times)
    if len(events) >= repeat_err_thresh:
        tail = events[-repeat_err_thresh:]
        if all(e.get("isError") for e in tail) and len({e.get("actionSig") for e in tail}) == 1:
            last = tail[-1]
            faults.append(
                {
                    "code": "REPEATING_ACTION_ERROR",
                    "severity": "critical",
                    "message": (
                        f"Identical tool call '{last.get('tool')}' failed {repeat_err_thresh} "
                        f"consecutive times ({last.get('error', 'error')}). Change strategy or inspect root cause."
                    ),
                    "tool": last.get("tool"),
                    "actionSig": last.get("actionSig"),
                }
            )

    # 2. REPEATING_ACTION_OBSERVATION (OpenHands: identical action+result >= 4 consecutive times)
    if len(events) >= repeat_obs_thresh:
        tail = events[-repeat_obs_thresh:]
        if (
            len({e.get("actionSig") for e in tail}) == 1
            and len({e.get("obsFp") for e in tail}) == 1
        ):
            last = tail[-1]
            faults.append(
                {
                    "code": "REPEATING_ACTION_OBSERVATION",
                    "severity": "high",
                    "message": (
                        f"Tool call '{last.get('tool')}' produced identical output {repeat_obs_thresh} "
                        "consecutive times with zero forward progress."
                    ),
                    "tool": last.get("tool"),
                    "actionSig": last.get("actionSig"),
                }
            )

    # 3. PING_PONG_LOOP (A -> B -> A -> B repeating >= 2 full cycles)
    pp_len = DEFAULT_PING_PONG_CYCLES * 2
    if len(events) >= pp_len:
        tail = events[-pp_len:]
        sigs = [e.get("actionSig") for e in tail]
        if sigs[0] != sigs[1] and all(sigs[i] == sigs[i % 2] for i in range(pp_len)):
            faults.append(
                {
                    "code": "PING_PONG_LOOP",
                    "severity": "high",
                    "message": (
                        f"Alternating tool loop detected ({tail[0].get('tool')} <-> {tail[1].get('tool')} "
                        f"repeated {DEFAULT_PING_PONG_CYCLES}x). Break out and reassess."
                    ),
                }
            )

    # 4. ERROR_BURST (>= 4 errors in last 6 tool calls, catching mutated-arg thrashing)
    if len(events) >= burst_thresh:
        window = events[-burst_window:]
        err_events = [e for e in window if e.get("isError")]
        if len(err_events) >= burst_thresh:
            faults.append(
                {
                    "code": "ERROR_BURST",
                    "severity": "high",
                    "message": (
                        f"{len(err_events)} of the last {len(window)} tool calls failed. "
                        "Pause retrying, inspect full error diagnostics, and fix the underlying root cause."
                    ),
                    "errorCount": len(err_events),
                    "windowSize": len(window),
                }
            )

    # 5a. TIGHT_POLLING_LOOP (>= 3 consecutive status/list polls within window)
    if len(events) >= DEFAULT_TIGHT_POLL_THRESHOLD:
        tail = events[-DEFAULT_TIGHT_POLL_THRESHOLD:]
        if all(e.get("isPoll") for e in tail):
            span = float(tail[-1].get("ts", now)) - float(tail[0].get("ts", now))
            if span <= DEFAULT_TIGHT_POLL_WINDOW_SEC:
                faults.append(
                    {
                        "code": "TIGHT_POLLING_LOOP",
                        "severity": "medium",
                        "message": (
                            f"{DEFAULT_TIGHT_POLL_THRESHOLD} consecutive status polls detected in {span:.0f}s. "
                            "Stop polling in a loop — end your turn for reactive wakeup or inspect/kill stalled workers."
                        ),
                    }
                )

    # 5b. SUBAGENT_OR_TASK_HANG (Silent/errored async workers beyond stall_sec)
    for wid, worker in (state.get("asyncWorkers") or {}).items():
        if worker.get("status") != "running":
            continue
        last_seen = float(worker.get("lastSeenAt") or worker.get("startedAt") or now)
        # If brain_root is available and wid is a UUID, inspect live subagent transcript!
        if brain_root and UUID_RE.fullmatch(wid):
            sub_transcript = brain_root / wid / ".system_generated" / "logs" / "transcript.jsonl"
            sub_entries = read_transcript_entries(str(sub_transcript), max_lines=20)
            if sub_entries:
                latest_sub = sub_entries[-1]
                sub_ts = parse_iso_timestamp(latest_sub.get("created_at"))
                if sub_ts is not None:
                    last_seen = max(last_seen, sub_ts)
                if str(latest_sub.get("status", "")).upper() == "ERROR":
                    faults.append(
                        {
                            "code": "SUBAGENT_ERROR",
                            "severity": "critical",
                            "workerId": wid,
                            "message": (
                                f"Subagent '{worker.get('label', wid)}' ({wid}) terminated or errored at "
                                f"step {latest_sub.get('step_index')}. Inspect transcript or reassign."
                            ),
                        }
                    )
                    continue
        elapsed = now - last_seen
        if elapsed >= stall_sec:
            faults.append(
                {
                    "code": "SUBAGENT_OR_TASK_HANG",
                    "severity": "high",
                    "workerId": wid,
                    "elapsedSec": round(elapsed, 1),
                    "message": (
                        f"Async worker '{worker.get('label', wid)}' ({wid}) has been silent for "
                        f"{int(elapsed)}s (threshold {stall_sec}s). Inspect status, nudge, or kill and reassign."
                    ),
                }
            )

    # 6. CONTEXT_BUDGET_WATCHDOG (SJ Cad 60% warn / 70% hard handoff ceiling)
    context_limit = int(os.environ.get("SJCAD_MONITOR_CONTEXT_WINDOW", DEFAULT_CONTEXT_WINDOW_TOKENS))
    latest_tokens = 0
    for entry in reversed(transcript_entries or []):
        if entry.get("type") == "PLANNER_RESPONSE":
            latest_tokens = int(entry.get("input_tokens") or 0) + int(entry.get("cache_read_tokens") or 0)
            if latest_tokens > 0:
                break
    ratio = (latest_tokens / context_limit) if context_limit > 0 else 0.0
    if ratio >= DEFAULT_CONTEXT_HARD_RATIO or (invocation_num is not None and invocation_num >= DEFAULT_INVOCATION_HARD):
        faults.append(
            {
                "code": "CONTEXT_BUDGET_HARD_CEILING",
                "severity": "high",
                "contextRatio": round(ratio, 3),
                "invocationNum": invocation_num,
                "message": (
                    f"Context/turn ceiling reached (~{ratio * 100:.1f}% tokens, invocation #{invocation_num}). "
                    "Per SJ Cad Zero-Compaction Rule (70% ceiling), stop starting new sub-tasks and write a clean handoff."
                ),
            }
        )
    elif ratio >= DEFAULT_CONTEXT_WARN_RATIO or (invocation_num is not None and invocation_num >= DEFAULT_INVOCATION_WARN):
        faults.append(
            {
                "code": "CONTEXT_BUDGET_WARNING",
                "severity": "medium",
                "contextRatio": round(ratio, 3),
                "invocationNum": invocation_num,
                "message": (
                    f"Context/turn budget approaching 70% ceiling (~{ratio * 100:.1f}% tokens, invocation #{invocation_num}). "
                    "Begin wrapping up verification and prepare a clean checkpoint."
                ),
            }
        )

    return faults


def should_deny_pre_tool_use(
    state: dict[str, Any],
    *,
    tool_name: str,
    args: dict[str, Any] | None,
    cwd: str | None,
    contract: dict[str, Any] | None = None,
) -> tuple[bool, str]:
    """Deterministic PreToolUse circuit breaker & scope/invariant guard."""
    args = args or {}

    # 1. File-write scope & North Star guard
    if tool_name in {"write_file", "edit_file"}:
        rel = normalize_rel_path(str(args.get("Path", "")), cwd)
        allow_ns = bool((contract or {}).get("allowNorthStarEdit", False))
        if rel == "docs/architecture/NORTH-STAR.md" and not allow_ns:
            return (
                True,
                "Madison Monitor blocked write to immutable docs/architecture/NORTH-STAR.md "
                "(set allowNorthStarEdit: true in task-contract.json only with explicit owner ADR approval).",
            )
        forbidden = list((contract or {}).get("forbiddenFiles", []))
        if rel and forbidden:
            matched = matches_any_glob(rel, forbidden)
            if matched:
                return (
                    True,
                    f"Madison Monitor scope violation: '{rel}' matches forbidden ownership glob '{matched}' "
                    "in active task-contract.json.",
                )

    # 2. Identical failing-loop mechanical circuit breaker
    deny_thresh = int(os.environ.get("SJCAD_MONITOR_DENY_REPEAT_ERRORS", DEFAULT_REPEAT_ERROR_THRESHOLD))
    events = list(state.get("events", []))
    if deny_thresh > 0 and len(events) >= deny_thresh:
        sig = action_signature(tool_name, args)
        tail = events[-deny_thresh:]
        if all(e.get("isError") and e.get("actionSig") == sig for e in tail):
            return (
                True,
                f"Madison Monitor circuit breaker tripped: identical '{tool_name}' call already failed "
                f"{deny_thresh} consecutive times ({tail[-1].get('error', 'error')}). "
                "Modify parameters or diagnose root cause before retrying.",
            )

    return False, ""


def _scan_added_lines_for_file(current_file: str, lines: list[str], violations: list[dict[str, Any]]) -> None:
    for added in lines:
        # Anti-weakening guard inside test files
        if ".test." in current_file or ".spec." in current_file or "/tests/" in current_file:
            if FORBIDDEN_TEST_WEAKENING_RE.search(added):
                violations.append(
                    {
                        "code": "TEST_WEAKENING_DETECTED",
                        "file": current_file,
                        "message": f"Forbidden skipped/focused test marker added in {current_file}: {added.strip()[:120]}",
                    }
                )

        # 6-package headless separation guard
        for pkg in HEADLESS_PACKAGES:
            prefix = f"packages/{pkg}/src/"
            if current_file.startswith(prefix):
                if FORBIDDEN_HEADLESS_IMPORT_RE.search(added):
                    violations.append(
                        {
                            "code": "HEADLESS_BOUNDARY_VIOLATION",
                            "file": current_file,
                            "message": f"DOM/Three.js reference added in headless package {current_file}: {added.strip()[:120]}",
                        }
                    )
                if "occt-wasm" in added and current_file != "packages/kernel/src/adapter/occt-wasm-kernel.ts":
                    if re.search(r"""\b(?:import|from|require)\b.*occt-wasm""", added):
                        violations.append(
                            {
                                "code": "OCCT_BOUNDARY_VIOLATION",
                                "file": current_file,
                                "message": f"Direct occt-wasm import outside adapter in {current_file}: {added.strip()[:120]}",
                            }
                        )


def scan_git_diff_invariants(cwd: str | None, edited_files: list[str]) -> list[dict[str, Any]]:
    """Inspect added lines in edited workspace files (tracked diff + new untracked files) for SJ Cad invariants."""
    violations: list[dict[str, Any]] = []
    if not cwd or not edited_files:
        return violations

    scoped = [f for f in edited_files if f and not f.startswith("scripts/agent-monitor/")]
    if not scoped:
        return violations

    seen_in_diff: set[str] = set()
    try:
        proc = subprocess.run(
            ["git", "diff", "--no-ext-diff", "--no-prefix", "--unified=0", "--", *scoped],
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=3,
            check=False,
        )
        current_file = ""
        added_by_file: dict[str, list[str]] = {}
        for line in proc.stdout.splitlines():
            if line.startswith("+++ "):
                target = line[4:].strip()
                current_file = "" if target == "/dev/null" else target
                if current_file:
                    seen_in_diff.add(current_file)
                    added_by_file.setdefault(current_file, [])
                continue
            if not line.startswith("+") or line.startswith("+++"):
                continue
            if current_file:
                added_by_file.setdefault(current_file, []).append(line[1:])
        for fname, lines in added_by_file.items():
            _scan_added_lines_for_file(fname, lines, violations)
    except (OSError, subprocess.SubprocessError):
        pass

    # Also scan newly created untracked files that git diff omits
    root = Path(cwd)
    for rel in scoped:
        if rel in seen_in_diff:
            continue
        p = root / rel
        if p.is_file():
            try:
                _scan_added_lines_for_file(rel, p.read_text(encoding="utf-8", errors="replace").splitlines(), violations)
            except OSError:
                continue
    return violations


def last_assistant_declared_blocked(transcript_entries: list[dict[str, Any]]) -> bool:
    for entry in reversed(transcript_entries):
        if entry.get("type") == "PLANNER_RESPONSE":
            text = str(entry.get("content", "") or "")
            if re.search(r"\b(BLOCKED|CANNOT PROCEED|FAILED TO VERIFY|ESCALAT)", text, re.I):
                return True
            return False
    return False


def evaluate_readiness_gate(
    state: dict[str, Any],
    *,
    cwd: str | None,
    transcript_entries: list[dict[str, Any]] | None = None,
    contract: dict[str, Any] | None = None,
    fully_idle: bool = True,
) -> list[dict[str, Any]]:
    """Evaluate Readiness & Stated-Task Compliance before allowing agent Stop."""
    issues: list[dict[str, Any]] = []
    entries = transcript_entries or []
    events = list(state.get("events", []))

    # Reactive-wakeup guard: if agent just launched/messaged an async worker and is yielding cleanly, allow!
    if not fully_idle and events:
        last_ev = events[-1]
        if last_ev.get("isAsyncLaunch") and not last_ev.get("isError"):
            return []

    last_code_edit = int(state.get("lastCodeEditSeq", 0))
    last_verify = int(state.get("lastVerifySeq", 0))
    last_verify_passed = state.get("lastVerifyPassed")
    code_files = list(state.get("codeEditedFiles", []))
    all_edited = list(state.get("editedFiles", []))
    declared_blocked = last_assistant_declared_blocked(entries)

    # 1. Unverified code edits check
    if last_code_edit > 0 and last_code_edit > last_verify and not declared_blocked:
        issues.append(
            {
                "code": "UNVERIFIED_CODE_EDITS",
                "message": (
                    f"Code/config files were edited ({', '.join(code_files[-5:])}) with no verification "
                    "command executed after the latest edit. Run tests/typecheck/lint before stopping."
                ),
                "files": code_files,
            }
        )

    # 2. Failing verification check
    if last_verify > 0 and last_verify_passed is False and not declared_blocked:
        issues.append(
            {
                "code": "FAILING_VERIFICATION",
                "message": (
                    f"Latest verification command failed (exit {state.get('lastVerifyExitCode')}): "
                    f"`{state.get('lastVerifyCommand', '')}`. Fix the failure or report BLOCKED explicitly."
                ),
            }
        )

    # 3. Stated Task Contract compliance checks
    if contract:
        repo_root = Path(cwd) if cwd else Path.cwd()

        for req_file in contract.get("requiredFiles", []):
            p = repo_root / req_file
            if not p.is_file() or p.stat().st_size == 0:
                issues.append(
                    {
                        "code": "MISSING_REQUIRED_FILE",
                        "file": req_file,
                        "message": f"Stated task contract requires non-empty file '{req_file}', which is missing or empty.",
                    }
                )

        forbidden_globs = list(contract.get("forbiddenFiles", []))
        for edited in all_edited:
            matched = matches_any_glob(edited, forbidden_globs)
            if matched:
                issues.append(
                    {
                        "code": "FORBIDDEN_FILE_MODIFIED",
                        "file": edited,
                        "message": f"Modified file '{edited}' violates forbidden ownership pattern '{matched}'.",
                    }
                )

        passed_after_edit = [
            item.get("command", "")
            for item in state.get("passedCommands", [])
            if int(item.get("seq", 0)) >= last_code_edit
        ]
        for req_cmd in contract.get("requiredCommands", []):
            try:
                ok = any(re.search(req_cmd, cmd, re.I) for cmd in passed_after_edit)
            except re.error:
                ok = any(req_cmd.lower() in cmd.lower() for cmd in passed_after_edit)
            if not ok and not declared_blocked:
                issues.append(
                    {
                        "code": "MISSING_REQUIRED_VERIFICATION",
                        "commandPattern": req_cmd,
                        "message": (
                            f"Stated task contract requires passing command matching `{req_cmd}` "
                            "after the latest code edit."
                        ),
                    }
                )

        for check in contract.get("acceptanceChecks", []):
            target = check.get("path", "")
            regex = check.get("containsRegex", "")
            desc = check.get("description", regex)
            p = repo_root / target
            if not p.is_file():
                issues.append(
                    {
                        "code": "ACCEPTANCE_CHECK_FAILED",
                        "file": target,
                        "message": f"Acceptance check failed ({desc}): file '{target}' does not exist.",
                    }
                )
                continue
            try:
                body = p.read_text(encoding="utf-8", errors="replace")
                if regex and not re.search(regex, body, re.M):
                    issues.append(
                        {
                            "code": "ACCEPTANCE_CHECK_FAILED",
                            "file": target,
                            "message": f"Acceptance check failed ({desc}): pattern `{regex}` not found in '{target}'.",
                        }
                    )
            except OSError:
                issues.append(
                    {
                        "code": "ACCEPTANCE_CHECK_FAILED",
                        "file": target,
                        "message": f"Acceptance check failed ({desc}): unable to read '{target}'.",
                    }
                )

    # 4. SJ Cad diff invariants (skipped tests, headless boundaries, occt-wasm seam)
    issues.extend(scan_git_diff_invariants(cwd, all_edited))

    return issues


def _collect_git_snapshot(cwd: str | None) -> dict[str, str]:
    snapshot = {"branch": "unknown", "head": "unknown", "dirtyCount": "0"}
    if not cwd:
        return snapshot
    try:
        br = subprocess.run(
            ["git", "rev-parse", "--abbrev-ref", "HEAD"],
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=2,
            check=False,
        )
        if br.returncode == 0 and br.stdout.strip():
            snapshot["branch"] = br.stdout.strip()
        hd = subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"],
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=2,
            check=False,
        )
        if hd.returncode == 0 and hd.stdout.strip():
            snapshot["head"] = hd.stdout.strip()
        st = subprocess.run(
            ["git", "status", "--porcelain"],
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=2,
            check=False,
        )
        if st.returncode == 0:
            snapshot["dirtyCount"] = str(len([l for l in st.stdout.splitlines() if l.strip()]))
    except (OSError, subprocess.SubprocessError):
        pass
    return snapshot


def classify_difficult_error(
    state: dict[str, Any],
    *,
    liveness_faults: list[dict[str, Any]] | None = None,
    readiness_issues: list[dict[str, Any]] | None = None,
    stop_error: str = "",
) -> dict[str, Any]:
    """Score whether observed errors represent a genuinely difficult issue warranting
    automatic escalation to Benjamin Franklin (@franklin) on a frontier Claude model.
    """
    faults = liveness_faults or []
    issues = readiness_issues or []
    events = list(state.get("events", []))
    error_events = [e for e in events if e.get("isError")]

    score = 0
    triggers: list[str] = []
    fault_codes = {f.get("code", "") for f in faults}
    issue_codes = {i.get("code", "") for i in issues}

    # Structural persistence / stall triggers (high confidence of non-trivial root cause)
    if "REPEATING_ACTION_ERROR" in fault_codes:
        score += 4
        triggers.append("REPEATING_ACTION_ERROR")
    if "ERROR_BURST" in fault_codes:
        score += 4
        triggers.append("ERROR_BURST")
    if "SUBAGENT_ERROR" in fault_codes:
        score += 4
        triggers.append("SUBAGENT_ERROR")
    if "SUBAGENT_OR_TASK_HANG" in fault_codes:
        score += 4
        triggers.append("SUBAGENT_OR_TASK_HANG")
    if "PING_PONG_LOOP" in fault_codes and error_events:
        score += 3
        triggers.append("PING_PONG_LOOP_WITH_ERRORS")
    if stop_error.strip():
        score += 4
        triggers.append("STOP_EXECUTION_ERROR")

    consec_verify_fails = int(state.get("consecutiveVerifyFailures", 0))
    if consec_verify_fails >= 2:
        score += 4
        triggers.append(f"REPEATED_VERIFY_FAILURE({consec_verify_fails}x)")
    elif "FAILING_VERIFICATION" in issue_codes and len(error_events) >= 2:
        score += 3
        triggers.append("PERSISTENT_FAILING_VERIFICATION")

    # Inspect recent error text for complex domain signatures
    recent_err_blobs = [
        f"{e.get('command', '')} {e.get('error', '')} {e.get('errorSnippet', '')}"
        for e in error_events[-6:]
    ]
    if stop_error:
        recent_err_blobs.append(stop_error)
    combined_err_text = "\n".join(recent_err_blobs)

    matched_categories: list[str] = []
    matched_signatures: list[str] = []
    for cat_name, regex in HARD_ERROR_SIGNATURES:
        hits = regex.findall(combined_err_text)
        if hits:
            matched_categories.append(cat_name)
            for h in hits[:4]:
                token = h if isinstance(h, str) else h[0]
                if token.lower() not in {s.lower() for s in matched_signatures}:
                    matched_signatures.append(token)

    # Complex domain errors that repeat >= 2 times earn a difficulty boost
    if matched_categories and len(error_events) >= 2:
        score += 2
        triggers.append(f"COMPLEX_DOMAIN_REPEAT({matched_categories[0]})")
    elif matched_categories and score > 0:
        score += 1

    threshold = int(os.environ.get("SJCAD_MONITOR_DIFFICULT_THRESHOLD", DEFAULT_DIFFICULT_SCORE_THRESHOLD))
    is_difficult = score >= threshold
    primary_category = matched_categories[0] if matched_categories else (
        "subagent-hang-or-crash" if ({"SUBAGENT_ERROR", "SUBAGENT_OR_TASK_HANG"} & fault_codes)
        else "persistent-execution-failure"
    )

    last_err = error_events[-1] if error_events else {}
    summary = (
        stop_error.strip()[:180]
        or str(last_err.get("error", "")).strip()[:180]
        or (faults[0].get("message", "")[:180] if faults else "Difficult recurring error")
    )
    fingerprint = stable_hash(
        {
            "category": primary_category,
            "triggers": sorted(triggers),
            "lastTool": last_err.get("tool", ""),
            "lastSig": last_err.get("actionSig", ""),
            "lastErr": str(last_err.get("error", ""))[:120],
            "stopErr": stop_error[:120],
        }
    )

    return {
        "isDifficult": is_difficult,
        "score": score,
        "threshold": threshold,
        "category": primary_category,
        "triggers": triggers,
        "matchedSignatures": matched_signatures[:8],
        "fingerprint": fingerprint,
        "summary": summary,
    }


def build_franklin_claude_prompt(
    state: dict[str, Any],
    *,
    classification: dict[str, Any],
    cwd: str | None = None,
    liveness_faults: list[dict[str, Any]] | None = None,
    readiness_issues: list[dict[str, Any]] | None = None,
    contract: dict[str, Any] | None = None,
    stop_error: str = "",
    extra_reason: str = "",
) -> str:
    """Build a Claude-calibrated semantic XML research escalation prompt for
    Benjamin Franklin (@franklin) running on a frontier Claude model (e.g., Opus 5.5).
    """
    git_info = _collect_git_snapshot(cwd)
    conv_id = state.get("conversationId") or "unknown"
    stated_task = (
        (contract or {}).get("task")
        or state.get("lastUserInput")
        or "(No explicit task contract recorded; inspect active branch and recent edits.)"
    )
    edited_files = list(state.get("editedFiles", []))
    error_events = [e for e in state.get("events", []) if e.get("isError")]

    # Deduplicate failed attempts already tried
    seen_attempts: set[str] = set()
    failed_attempts: list[str] = []
    for ev in error_events[-8:]:
        cmd_or_tool = ev.get("command") or ev.get("tool") or "unknown_tool"
        key = f"{cmd_or_tool}::{ev.get('error', '')}"
        if key in seen_attempts:
            continue
        seen_attempts.add(key)
        exit_part = f" (exit {ev.get('exitCode')})" if ev.get("exitCode") is not None else ""
        failed_attempts.append(f"- `{cmd_or_tool}`{exit_part}: {ev.get('error', 'error')}")

    evidence_blocks: list[str] = []
    if stop_error.strip():
        evidence_blocks.append(f"Terminal execution error: {stop_error.strip()}")
    for fault in liveness_faults or []:
        evidence_blocks.append(f"- [{fault.get('code')}] {fault.get('message')}")
    for issue in readiness_issues or []:
        evidence_blocks.append(f"- [{issue.get('code')}] {issue.get('message')}")
    for ev in error_events[-4:]:
        snippet = str(ev.get("errorSnippet", "") or "").strip()
        label = ev.get("command") or ev.get("tool") or "tool"
        if snippet:
            evidence_blocks.append(f"\nRecent failing output (`{label}`, step {ev.get('stepIdx')}):\n{snippet}")
        else:
            evidence_blocks.append(f"- Step {ev.get('stepIdx')} `{label}` failed: {ev.get('error', 'error')}")

    if not evidence_blocks:
        evidence_blocks.append("- No verbatim error trace captured; inspect transcript and recent git diff.")

    files_text = "\n".join(f"- {f}" for f in edited_files) if edited_files else "- (None recorded yet)"
    attempts_text = "\n".join(failed_attempts) if failed_attempts else "- (None recorded)"
    extra_block = f"\nAdditional escalation context: {extra_reason.strip()}" if extra_reason.strip() else ""
    triggers_str = ", ".join(classification.get("triggers", [])) or "manual-escalation"
    sigs_str = ", ".join(classification.get("matchedSignatures", [])) or "none"

    return f"""<!--
SJ Cad Madison Monitor — Auto-Generated Franklin Research Escalation (Claude Frontier Prompt)
Generated: {utc_now_iso()}
Target Agent: Benjamin Franklin (@franklin, .agents/agents/franklin.md)
Target Model: Claude Frontier (Opus 5.5 / highest available Claude reasoning model — never flash/flash_lite)
Swarm Dispatch: swarm(action="add", name="franklin-researcher", model="<top-claude-opus-id>", workspace="inherit", brief=<contents below>)
Standalone Dispatch: Copy everything below directly into Claude (Chat, Claude Code, or Cowork).
-->

<role>
You are Benjamin Franklin (@franklin), SJ Cad's Principal CAD/CAM Researcher, operating on a frontier Claude reasoning model to solve a difficult engineering failure that stalled an autonomous execution worker.
</role>

<context>
Repository: {cwd or '/home/dac/projects/sjcad'}
Git Branch / HEAD: {git_info['branch']} @ {git_info['head']} (dirty entries: {git_info['dirtyCount']})
Source Conversation ID: {conv_id}
Difficulty Classification: {classification.get('category')} (score {classification.get('score')}/{classification.get('threshold')}; triggers: {triggers_str}; matched signatures: {sigs_str})
Files Touched in Session:
{files_text}{extra_block}
</context>

<stated_task>
{stated_task}
</stated_task>

<failure_evidence>
{chr(10).join(evidence_blocks)}
</failure_evidence>

<failed_attempts>
The worker already tried the following failing actions without resolving the root cause. Analyze why they failed rather than repeating them:
{attempts_text}
</failed_attempts>

<constraints>
- Follow SJ Cad's immutable architecture in docs/architecture/NORTH-STAR.md so your solution integrates cleanly without regressing core guarantees.
- Keep all 6 domain packages (@sjcad/kernel, @sjcad/interchange, @sjcad/leather, @sjcad/horology, @sjcad/assembly, @sjcad/cam) free of DOM, Window, Three.js, and browser-storage imports, and keep occt-wasm confined to packages/kernel/src/adapter/occt-wasm-kernel.ts.
- Preserve domain precision tolerances (horology 1e-4 mm / 1e-6 mm solver, machining 1e-3 mm / 1e-5 mm, leather 5e-2 mm / 1e-4 mm), leak-free WASM handles (P-13 = 0), and the P-18 <= 500,000 B Brotli app JS budget, because SJ Cad rejects fixes that weaken tolerances or skip tests.
- Distinguish verified findings from hypotheses: inspect relevant source files or primary documentation directly, and label any unverified assumption explicitly as "Unverified — needs spike" instead of guessing.
- Do not edit production files directly unless explicitly instructed; produce a crisp research diagnosis and builder-ready patch specification.
</constraints>

<research_goal>
Based on the failure evidence and constraints above:
1. Identify the true underlying root cause (separating symptoms from mechanism).
2. Research proven solutions using primary documentation, library/kernel source behavior, and web research where applicable.
3. Recommend one concrete, lowest-risk solution architecture (not an undecided list of options) and explain why it outperforms alternatives.
4. Provide an exact, file-by-file remediation plan (target paths, key interfaces/code changes, edge cases, and rollback/safety guards) that @washington can implement immediately.
5. Specify exact runnable reproduction and verification commands that prove the failure is fixed with zero regressions.
</research_goal>

<output_contract>
Structure your response with these five concise sections:
1. Executive Diagnosis & Single Recommended Fix
2. Root-Cause Proof & Why Prior Attempts Failed
3. Candidate Comparison (brief table: option, mechanism, SJ Cad invariant fit, risk)
4. Builder-Ready Remediation Plan for @washington (exact files, changes, edge cases)
5. Binary Verification Commands & Unverified Assumptions (tag any unknowns as "Unverified — needs spike")
</output_contract>

<definition_of_done>
Your research response is complete when all three binary checks pass:
1. Root-Cause & Invariant Fit: Names the exact failure mechanism and proposes a fix that preserves SJ Cad's headless boundaries, precision tolerances, P-13 handle safety, and P-18 bundle budget.
2. Dead-End Elimination: Explains why the recorded failed attempts did not solve the issue and avoids recommending the same failing action.
3. Objective Verification & Honesty: Supplies runnable commands to verify the fix and explicitly flags any unverified behavior as "Unverified — needs spike".
</definition_of_done>
"""


def maybe_create_franklin_escalation(
    state_dir: Path,
    state: dict[str, Any],
    *,
    cwd: str | None = None,
    liveness_faults: list[dict[str, Any]] | None = None,
    readiness_issues: list[dict[str, Any]] | None = None,
    contract: dict[str, Any] | None = None,
    stop_error: str = "",
    force: bool = False,
    extra_reason: str = "",
    output_path: str | None = None,
) -> dict[str, Any] | None:
    """When errors are classified as difficult (or force=True), automatically write a
    deduplicated Claude-calibrated prompt for Benjamin Franklin (@franklin).
    """
    classification = classify_difficult_error(
        state,
        liveness_faults=liveness_faults,
        readiness_issues=readiness_issues,
        stop_error=stop_error,
    )
    if not force and not classification["isDifficult"]:
        return None

    fp = classification["fingerprint"]
    seen = list(state.get("escalatedFingerprints", []))
    if not force and fp in seen and state.get("latestFranklinPromptPath"):
        return {
            "created": False,
            "deduplicated": True,
            "path": state.get("latestFranklinPromptPath"),
            "latestPath": state.get("latestFranklinPromptPath"),
            "classification": classification,
        }

    prompt_text = build_franklin_claude_prompt(
        state,
        classification=classification,
        cwd=cwd,
        liveness_faults=liveness_faults,
        readiness_issues=readiness_issues,
        contract=contract,
        stop_error=stop_error,
        extra_reason=extra_reason,
    )

    esc_dir = state_dir / "franklin-escalations"
    esc_dir.mkdir(parents=True, exist_ok=True)
    ts_slug = _dt.datetime.now(_dt.timezone.utc).strftime("%Y%m%d-%H%M%S")
    cat_slug = re.sub(r"[^a-z0-9-]+", "-", classification["category"].lower()).strip("-") or "error"

    target_file = Path(output_path) if output_path else (esc_dir / f"{ts_slug}-{cat_slug}-franklin-claude.md")
    target_file.parent.mkdir(parents=True, exist_ok=True)
    target_file.write_text(prompt_text, encoding="utf-8")

    latest_file = esc_dir / "LATEST-FRANKLIN-CLAUDE-PROMPT.md"
    latest_file.write_text(prompt_text, encoding="utf-8")

    if fp not in seen:
        seen.append(fp)
    state["escalatedFingerprints"] = seen[-20:]
    state["latestFranklinPromptPath"] = str(latest_file)

    append_incident(
        state_dir,
        {
            "event": "FranklinEscalation",
            "code": "FRANKLIN_CLAUDE_ESCALATION_CREATED",
            "conversationId": state.get("conversationId", ""),
            "targetAgent": "franklin",
            "targetModel": "claude-frontier",
            "category": classification["category"],
            "score": classification["score"],
            "triggers": classification["triggers"],
            "promptPath": str(target_file),
            "latestPath": str(latest_file),
        },
    )

    return {
        "created": True,
        "deduplicated": False,
        "path": str(target_file),
        "latestPath": str(latest_file),
        "classification": classification,
    }
