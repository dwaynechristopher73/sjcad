#!/usr/bin/env python3
"""Comprehensive test suite for SJ Cad Madison Monitor (core, hook protocol, and CLI)."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

MONITOR_DIR = Path(__file__).resolve().parent
REPO_ROOT = MONITOR_DIR.parent.parent
if str(MONITOR_DIR) not in sys.path:
    sys.path.insert(0, str(MONITOR_DIR))

import core  # noqa: E402
import monitor_cli  # noqa: E402
import monitor_hook  # noqa: E402


class TestLivenessDetectors(unittest.TestCase):
    def test_repeating_action_error_and_pre_tool_circuit_breaker(self) -> None:
        state = core.default_state("conv-1")
        args = {"CommandLine": "npm run verify"}
        for i in range(3):
            core.record_post_tool_event(
                state,
                tool_name="run_command",
                args=args,
                step_idx=i + 1,
                error="exit status 1",
                cwd="/repo",
                now_ts=1000.0 + i,
            )

        faults = core.detect_liveness_faults(state, now_ts=1010.0)
        codes = {f["code"] for f in faults}
        self.assertIn("REPEATING_ACTION_ERROR", codes)

        deny, reason = core.should_deny_pre_tool_use(
            state, tool_name="run_command", args=args, cwd="/repo"
        )
        self.assertTrue(deny)
        self.assertIn("circuit breaker", reason.lower())

        # Different command must NOT be denied
        deny_other, _ = core.should_deny_pre_tool_use(
            state, tool_name="run_command", args={"CommandLine": "git status"}, cwd="/repo"
        )
        self.assertFalse(deny_other)

    def test_repeating_action_observation_loop(self) -> None:
        state = core.default_state("conv-2")
        for i in range(4):
            core.record_post_tool_event(
                state,
                tool_name="read_file",
                args={"Path": "/repo/foo.ts", "StartLine": 1, "EndLine": 50},
                step_idx=i + 1,
                error=None,
                cwd="/repo",
                transcript_entries=[{"step_index": i + 1, "content": "same file body"}],
                now_ts=1000.0 + i,
            )
        codes = {f["code"] for f in core.detect_liveness_faults(state, now_ts=1010.0)}
        self.assertIn("REPEATING_ACTION_OBSERVATION", codes)

    def test_distinct_reads_do_not_false_positive(self) -> None:
        state = core.default_state("conv-clean")
        for i in range(6):
            core.record_post_tool_event(
                state,
                tool_name="read_file",
                args={"Path": f"/repo/file_{i}.ts"},
                step_idx=i + 1,
                error=None,
                cwd="/repo",
                transcript_entries=[{"step_index": i + 1, "content": f"body {i}"}],
                now_ts=1000.0 + i,
            )
        faults = core.detect_liveness_faults(state, now_ts=1010.0)
        self.assertEqual(faults, [])

    def test_ping_pong_loop(self) -> None:
        state = core.default_state("conv-pp")
        seq = [
            ("read_file", {"Path": "/repo/a.ts"}),
            ("read_file", {"Path": "/repo/b.ts"}),
            ("read_file", {"Path": "/repo/a.ts"}),
            ("read_file", {"Path": "/repo/b.ts"}),
        ]
        for i, (tool, args) in enumerate(seq):
            core.record_post_tool_event(
                state, tool_name=tool, args=args, step_idx=i + 1, error=None, cwd="/repo", now_ts=1000.0 + i
            )
        codes = {f["code"] for f in core.detect_liveness_faults(state, now_ts=1010.0)}
        self.assertIn("PING_PONG_LOOP", codes)

    def test_error_burst_with_mutated_commands(self) -> None:
        state = core.default_state("conv-burst")
        for i in range(5):
            is_err = i != 1
            transcript = [{"step_index": i + 1, "content": f"Command exited with code {1 if is_err else 0}"}]
            core.record_post_tool_event(
                state,
                tool_name="run_command",
                args={"CommandLine": f"npm test -- shard={i}"},
                step_idx=i + 1,
                error=None,
                cwd="/repo",
                transcript_entries=transcript,
                now_ts=1000.0 + i,
            )
        codes = {f["code"] for f in core.detect_liveness_faults(state, now_ts=1010.0)}
        self.assertIn("ERROR_BURST", codes)

    def test_tight_polling_loop_and_subagent_hang_and_error(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            brain = Path(tmp)
            sub_id = "11111111-2222-3333-4444-555555555555"
            sub_logs = brain / sub_id / ".system_generated" / "logs"
            sub_logs.mkdir(parents=True)
            (sub_logs / "transcript.jsonl").write_text(
                json.dumps(
                    {
                        "step_index": 4,
                        "type": "GENERIC",
                        "status": "ERROR",
                        "created_at": "2026-11-29T18:00:00Z",
                        "content": "Fatal crash",
                    }
                )
                + "\n",
                encoding="utf-8",
            )

            state = core.default_state("coord")
            core.record_post_tool_event(
                state,
                tool_name="invoke_subagent",
                args={"TypeName": "continental-builder", "Role": "Track A"},
                step_idx=1,
                error=None,
                cwd="/repo",
                transcript_entries=[{"step_index": 1, "content": f"Launched conversationId: {sub_id}"}],
                now_ts=1000.0,
            )
            # Second worker that goes silent
            core.record_post_tool_event(
                state,
                tool_name="swarm",
                args={"action": "add", "name": "washington-track-b"},
                step_idx=2,
                error=None,
                cwd="/repo",
                now_ts=1000.0,
            )
            # Tight polling loop
            for i in range(3):
                core.record_post_tool_event(
                    state,
                    tool_name="manage_subagents",
                    args={"Action": "list"},
                    step_idx=10 + i,
                    error=None,
                    cwd="/repo",
                    now_ts=1400.0 + i * 5,
                )

            faults = core.detect_liveness_faults(state, brain_root=brain, now_ts=1420.0)
            codes = {f["code"] for f in faults}
            self.assertIn("TIGHT_POLLING_LOOP", codes)
            self.assertIn("SUBAGENT_ERROR", codes)
            self.assertIn("SUBAGENT_OR_TASK_HANG", codes)

    def test_context_budget_70_percent_hard_ceiling(self) -> None:
        state = core.default_state("ctx")
        transcript = [
            {
                "step_index": 10,
                "type": "PLANNER_RESPONSE",
                "input_tokens": 500_000,
                "cache_read_tokens": 220_000,
            }
        ]
        faults = core.detect_liveness_faults(state, transcript_entries=transcript, invocation_num=20)
        codes = {f["code"] for f in faults}
        self.assertIn("CONTEXT_BUDGET_HARD_CEILING", codes)


class TestReadinessAndContractGate(unittest.TestCase):
    def test_blocks_unverified_code_edits_and_allows_after_passing_verify(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            state = core.default_state("ready-1")
            core.record_post_tool_event(
                state,
                tool_name="edit_file",
                args={"Path": f"{tmp}/src/foo.ts"},
                step_idx=1,
                error=None,
                cwd=tmp,
            )
            issues = core.evaluate_readiness_gate(state, cwd=tmp, fully_idle=True)
            self.assertEqual([i["code"] for i in issues], ["UNVERIFIED_CODE_EDITS"])

            # Failing verify still blocks
            core.record_post_tool_event(
                state,
                tool_name="run_command",
                args={"CommandLine": "npm run test:unit"},
                step_idx=2,
                error=None,
                cwd=tmp,
                transcript_entries=[{"step_index": 2, "content": "Command exited with code 1"}],
            )
            issues_fail = core.evaluate_readiness_gate(state, cwd=tmp, fully_idle=True)
            self.assertEqual([i["code"] for i in issues_fail], ["FAILING_VERIFICATION"])

            # Passing verify clears the gate
            core.record_post_tool_event(
                state,
                tool_name="run_command",
                args={"CommandLine": "npm run test:unit"},
                step_idx=3,
                error=None,
                cwd=tmp,
                transcript_entries=[{"step_index": 3, "content": "Command exited with code 0"}],
            )
            issues_pass = core.evaluate_readiness_gate(state, cwd=tmp, fully_idle=True)
            self.assertEqual(issues_pass, [])

    def test_reactive_wakeup_yield_not_blocked(self) -> None:
        state = core.default_state("async-1")
        core.record_post_tool_event(
            state,
            tool_name="edit_file",
            args={"Path": "/repo/a.ts"},
            step_idx=1,
            error=None,
            cwd="/repo",
        )
        core.record_post_tool_event(
            state,
            tool_name="invoke_subagent",
            args={"TypeName": "jay", "Role": "QA Verifier"},
            step_idx=2,
            error=None,
            cwd="/repo",
        )
        issues = core.evaluate_readiness_gate(state, cwd="/repo", fully_idle=False)
        self.assertEqual(issues, [])

    def test_stated_task_contract_enforcement(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            contract = {
                "task": "Implement feature X",
                "requiredFiles": ["out/feature.py"],
                "forbiddenFiles": ["docs/prompts/NEXT-CHAT.md", "packages/kernel/src/index.ts"],
                "requiredCommands": [r"python3 -m unittest"],
                "acceptanceChecks": [
                    {"path": "out/feature.py", "containsRegex": r"def run_feature", "description": "entry fn"}
                ],
            }

            # PreToolUse blocks forbidden file & NORTH-STAR.md
            deny_forb, _ = core.should_deny_pre_tool_use(
                core.default_state(),
                tool_name="edit_file",
                args={"Path": f"{tmp}/docs/prompts/NEXT-CHAT.md"},
                cwd=tmp,
                contract=contract,
            )
            self.assertTrue(deny_forb)

            deny_ns, _ = core.should_deny_pre_tool_use(
                core.default_state(),
                tool_name="edit_file",
                args={"Path": f"{tmp}/docs/architecture/NORTH-STAR.md"},
                cwd=tmp,
                contract=contract,
            )
            self.assertTrue(deny_ns)

            # Missing required file & command fails readiness
            state = core.default_state("c1")
            issues = core.evaluate_readiness_gate(state, cwd=tmp, contract=contract, fully_idle=True)
            codes = {i["code"] for i in issues}
            self.assertIn("MISSING_REQUIRED_FILE", codes)
            self.assertIn("MISSING_REQUIRED_VERIFICATION", codes)
            self.assertIn("ACCEPTANCE_CHECK_FAILED", codes)

            # Satisfy all contract clauses
            (root / "out").mkdir()
            (root / "out" / "feature.py").write_text("def run_feature():\n    return True\n", encoding="utf-8")
            core.record_post_tool_event(
                state,
                tool_name="write_file",
                args={"Path": str(root / "out" / "feature.py")},
                step_idx=1,
                error=None,
                cwd=tmp,
                contract=contract,
            )
            core.record_post_tool_event(
                state,
                tool_name="run_command",
                args={"CommandLine": "python3 -m unittest out/test_feature.py"},
                step_idx=2,
                error=None,
                cwd=tmp,
                transcript_entries=[{"step_index": 2, "content": "Command exited with code 0"}],
                contract=contract,
            )
            self.assertEqual(core.evaluate_readiness_gate(state, cwd=tmp, contract=contract, fully_idle=True), [])

    def test_git_diff_invariant_scanner_catches_skip_and_three_in_headless(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=root, check=True)
            subprocess.run(["git", "config", "user.name", "Test"], cwd=root, check=True)
            (root / "packages" / "kernel" / "src").mkdir(parents=True)
            (root / "packages" / "kernel" / "tests").mkdir(parents=True)
            src_file = root / "packages" / "kernel" / "src" / "math.ts"
            test_file = root / "packages" / "kernel" / "tests" / "math.test.ts"
            src_file.write_text("export const x = 1;\n", encoding="utf-8")
            test_file.write_text("it('works', () => {});\n", encoding="utf-8")
            subprocess.run(["git", "add", "."], cwd=root, check=True)
            subprocess.run(["git", "commit", "-q", "-m", "init"], cwd=root, check=True)

            # Introduce forbidden DOM/Three import and skipped test (tracked diff) + untracked occt-wasm import
            src_file.write_text("import * as THREE from 'three';\nexport const x = THREE;\n", encoding="utf-8")
            test_file.write_text("it.skip('works', () => {});\n", encoding="utf-8")
            new_file = root / "packages" / "leather" / "src" / "bad.ts"
            new_file.parent.mkdir(parents=True)
            new_file.write_text("import occt from 'occt-wasm';\nexport const y = occt;\n", encoding="utf-8")

            violations = core.scan_git_diff_invariants(
                str(root),
                [
                    "packages/kernel/src/math.ts",
                    "packages/kernel/tests/math.test.ts",
                    "packages/leather/src/bad.ts",
                ],
            )
            codes = {v["code"] for v in violations}
            self.assertIn("HEADLESS_BOUNDARY_VIOLATION", codes)
            self.assertIn("TEST_WEAKENING_DETECTED", codes)
            self.assertIn("OCCT_BOUNDARY_VIOLATION", codes)


class TestHookProtocolAndCLI(unittest.TestCase):
    def _run_hook_subprocess(self, payload: dict[str, object], cwd: Path | None = None) -> dict[str, object]:
        # Run from `.agents/` exactly as Antigravity runs hooks.json commands
        run_cwd = cwd or (REPO_ROOT / ".agents")
        proc = subprocess.run(
            ["/usr/bin/python3", "../scripts/agent-monitor/monitor_hook.py"],
            cwd=run_cwd,
            input=json.dumps(payload),
            capture_output=True,
            text=True,
            timeout=10,
            check=True,
        )
        return json.loads(proc.stdout)

    def test_end_to_end_hook_lifecycle_and_anti_loop_stop_cap(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            art_dir = Path(tmp) / "artifacts"
            repo_dir = Path(tmp) / "repo"
            repo_dir.mkdir()
            conv = "e2e-conv-1"
            base = {
                "conversationId": conv,
                "artifactDirectoryPath": str(art_dir),
                "cwd": str(repo_dir),
                "lastUserInput": "Fix bug in worker",
            }

            # 1. PostToolUse: edit code file
            res_post = self._run_hook_subprocess(
                {
                    **base,
                    "hookEventName": "PostToolUse",
                    "stepIdx": 2,
                    "toolCall": {"id": "t1", "name": "edit_file", "args": {"Path": str(repo_dir / "app.ts")}},
                }
            )
            self.assertEqual(res_post, {})

            # 2. Stop #1: blocked because unverified code edit
            res_stop_1 = self._run_hook_subprocess(
                {
                    **base,
                    "hookEventName": "Stop",
                    "terminationReason": "NO_TOOL_CALL",
                    "fullyIdle": True,
                    "continuationActive": False,
                }
            )
            self.assertEqual(res_stop_1.get("decision"), "continue")
            self.assertIn("UNVERIFIED_CODE_EDITS", str(res_stop_1.get("reason")))

            # 3. Stop #2: blocked second time (max=2)
            res_stop_2 = self._run_hook_subprocess(
                {
                    **base,
                    "hookEventName": "Stop",
                    "terminationReason": "NO_TOOL_CALL",
                    "fullyIdle": True,
                    "continuationActive": True,
                }
            )
            self.assertEqual(res_stop_2.get("decision"), "continue")

            # 4. Stop #3: allowed by anti-loop cap!
            res_stop_3 = self._run_hook_subprocess(
                {
                    **base,
                    "hookEventName": "Stop",
                    "terminationReason": "NO_TOOL_CALL",
                    "fullyIdle": True,
                    "continuationActive": True,
                }
            )
            self.assertEqual(res_stop_3, {})

    def test_fail_open_on_malformed_stdin(self) -> None:
        proc = subprocess.run(
            ["/usr/bin/python3", str(MONITOR_DIR / "monitor_hook.py")],
            input="{NOT VALID JSON",
            capture_output=True,
            text=True,
            timeout=10,
            check=True,
        )
        self.assertEqual(json.loads(proc.stdout), {})

    def test_cli_init_contract_status_and_audit(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            contract_path = root / "task-contract.json"
            rc_init = monitor_cli.main(
                [
                    "init-contract",
                    "--output",
                    str(contract_path),
                    "--task",
                    "Create widget.py and test it",
                    "--require-file",
                    "widget.py",
                    "--require-cmd",
                    "unittest",
                    "--accept",
                    "widget.py::def widget",
                ]
            )
            self.assertEqual(rc_init, 0)
            self.assertTrue(contract_path.is_file())

            # Build a fake transcript with unverified edit -> expect exit 3 (FAIL_READINESS)
            transcript = root / "transcript.jsonl"
            transcript.write_text(
                "\n".join(
                    [
                        json.dumps({"step_index": 0, "type": "USER_INPUT", "content": "Create widget.py"}),
                        json.dumps(
                            {
                                "step_index": 1,
                                "type": "PLANNER_RESPONSE",
                                "tool_calls": [
                                    {"name": "write_file", "args": {"Path": f'"{root / "widget.py"}"'}}
                                ],
                            }
                        ),
                        json.dumps({"step_index": 2, "type": "GENERIC", "status": "DONE", "content": "Created"}),
                    ]
                )
                + "\n",
                encoding="utf-8",
            )
            (root / "widget.py").write_text("def widget():\n    return 42\n", encoding="utf-8")

            rc_fail = monitor_cli.main(
                ["audit", "--transcript", str(transcript), "--cwd", str(root), "--contract", str(contract_path)]
            )
            self.assertEqual(rc_fail, 3)

            # Append passing unittest run -> expect exit 0 (PASS)
            with transcript.open("a", encoding="utf-8") as fh:
                fh.write(
                    json.dumps(
                        {
                            "step_index": 3,
                            "type": "PLANNER_RESPONSE",
                            "tool_calls": [
                                {"name": "run_command", "args": {"CommandLine": '"python3 -m unittest"'}}
                            ],
                        }
                    )
                    + "\n"
                )
                fh.write(
                    json.dumps(
                        {
                            "step_index": 4,
                            "type": "GENERIC",
                            "status": "DONE",
                            "content": "Command exited with code 0\nOK",
                        }
                    )
                    + "\n"
                )

            rc_pass = monitor_cli.main(
                ["audit", "--transcript", str(transcript), "--cwd", str(root), "--contract", str(contract_path)]
            )
            self.assertEqual(rc_pass, 0)

    def test_pre_invocation_alert_and_session_start_contract_and_cli_status(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            art_dir = Path(tmp) / "artifacts"
            sdir = core.resolve_state_dir(str(art_dir), "conv-alert")
            (sdir / "task-contract.json").write_text(
                json.dumps({"task": "Deploy Madison Monitor", "stallTimeoutSec": 5}),
                encoding="utf-8",
            )
            base = {
                "conversationId": "conv-alert",
                "artifactDirectoryPath": str(art_dir),
                "cwd": tmp,
            }

            # SessionStart injects contract active message
            res_start = self._run_hook_subprocess({**base, "hookEventName": "SessionStart"})
            self.assertIn("injectSteps", res_start)
            self.assertIn(
                "Deploy Madison Monitor",
                res_start["injectSteps"][0]["systemMessage"]["systemMessage"],
            )

            # 3 repeating errors -> PreToolUse denies & PreInvocation injects watchdog alert
            for i in range(3):
                self._run_hook_subprocess(
                    {
                        **base,
                        "hookEventName": "PostToolUse",
                        "stepIdx": i + 1,
                        "error": "exit status 1",
                        "toolCall": {"id": f"t{i}", "name": "run_command", "args": {"CommandLine": "false"}},
                    }
                )

            res_pre_tool = self._run_hook_subprocess(
                {
                    **base,
                    "hookEventName": "PreToolUse",
                    "stepIdx": 4,
                    "toolCall": {"id": "t4", "name": "run_command", "args": {"CommandLine": "false"}},
                }
            )
            self.assertEqual(res_pre_tool.get("decision"), "deny")

            res_pre_inv = self._run_hook_subprocess(
                {**base, "hookEventName": "PreInvocation", "invocationNum": 5}
            )
            self.assertIn("injectSteps", res_pre_inv)
            msg = res_pre_inv["injectSteps"][0]["systemMessage"]["systemMessage"]
            self.assertIn("REPEATING_ACTION_ERROR", msg)

            # CLI status reports exit code 2 (ALERT)
            rc_status = monitor_cli.main(["status", "--state-dir", str(sdir)])
            self.assertEqual(rc_status, 2)

    def test_franklin_claude_auto_escalation_and_dedup_and_cli(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            art_dir = Path(tmp) / "artifacts"
            repo_dir = Path(tmp) / "repo"
            repo_dir.mkdir()
            transcript = Path(tmp) / "transcript.jsonl"
            transcript.write_text(
                "\n".join(
                    [
                        json.dumps(
                            {
                                "step_index": 1,
                                "type": "GENERIC",
                                "status": "DONE",
                                "content": "Command exited with code 1\nError: single minor lint issue",
                            }
                        ),
                        json.dumps(
                            {
                                "step_index": 2,
                                "type": "GENERIC",
                                "status": "DONE",
                                "content": "Command exited with code 1\nRuntimeError: memory access out of bounds in occt BOPAlgo_PaveFiller booleanOp",
                            }
                        ),
                        json.dumps(
                            {
                                "step_index": 3,
                                "type": "GENERIC",
                                "status": "DONE",
                                "content": "Command exited with code 1\nRuntimeError: memory access out of bounds in occt BOPAlgo_PaveFiller booleanOp (P-13 handle leak)",
                            }
                        ),
                    ]
                )
                + "\n",
                encoding="utf-8",
            )
            base = {
                "conversationId": "conv-franklin",
                "artifactDirectoryPath": str(art_dir),
                "transcriptPath": str(transcript),
                "cwd": str(repo_dir),
                "lastUserInput": "Fix OCCT booleanOp WASM crash on tangent cylinders",
            }

            # Single trivial non-verify error must NOT escalate
            self._run_hook_subprocess(
                {
                    **base,
                    "hookEventName": "PostToolUse",
                    "stepIdx": 1,
                    "toolCall": {"id": "t1", "name": "run_command", "args": {"CommandLine": "echo oops && exit 1"}},
                }
            )
            res_minor = self._run_hook_subprocess({**base, "hookEventName": "PreInvocation", "invocationNum": 2})
            self.assertEqual(res_minor, {})

            # Two consecutive complex WASM/OCCT verification failures MUST auto-escalate to Mr. Franklin on Claude
            for idx, cmd in [(2, "npm run test:unit -- boolean"), (3, "npm run test:unit -- boolean --bail")]:
                self._run_hook_subprocess(
                    {
                        **base,
                        "hookEventName": "PostToolUse",
                        "stepIdx": idx,
                        "toolCall": {"id": f"t{idx}", "name": "run_command", "args": {"CommandLine": cmd}},
                    }
                )

            res_esc = self._run_hook_subprocess({**base, "hookEventName": "PreInvocation", "invocationNum": 4})
            self.assertIn("injectSteps", res_esc)
            sys_step = res_esc["injectSteps"][0]["systemMessage"]
            self.assertIn("FRANKLIN_CLAUDE", sys_step["systemMessage"])
            self.assertIn("LATEST-FRANKLIN-CLAUDE-PROMPT.md", sys_step["systemMessage"])
            self.assertIn("user_markdown", sys_step.get("metadata", {}))

            latest_prompt = art_dir / "agent-monitor" / "franklin-escalations" / "LATEST-FRANKLIN-CLAUDE-PROMPT.md"
            self.assertTrue(latest_prompt.is_file())
            body = latest_prompt.read_text(encoding="utf-8")
            # Verify Claude semantic XML calibration & verbatim failure evidence
            for tag in [
                "<role>",
                "<context>",
                "<stated_task>",
                "<failure_evidence>",
                "<failed_attempts>",
                "<constraints>",
                "<research_goal>",
                "<output_contract>",
                "<definition_of_done>",
            ]:
                self.assertIn(tag, body)
            self.assertIn("Claude Frontier", body)
            self.assertIn("BOPAlgo_PaveFiller", body)
            self.assertIn("wasm-occt-geometry", body)

            # Second PreInvocation without new errors is deduplicated (no duplicate prompt spam)
            esc_files_before = sorted((art_dir / "agent-monitor" / "franklin-escalations").glob("*-franklin-claude.md"))
            res_dup = self._run_hook_subprocess({**base, "hookEventName": "PreInvocation", "invocationNum": 5})
            self.assertEqual(res_dup, {})
            esc_files_after = sorted((art_dir / "agent-monitor" / "franklin-escalations").glob("*-franklin-claude.md"))
            self.assertEqual(len(esc_files_before), len(esc_files_after))

            # Stop on ERROR also generates Franklin prompt on disk
            art_err = Path(tmp) / "artifacts-err"
            self._run_hook_subprocess(
                {
                    "conversationId": "conv-stop-err",
                    "artifactDirectoryPath": str(art_err),
                    "cwd": str(repo_dir),
                    "hookEventName": "Stop",
                    "terminationReason": "ERROR",
                    "error": "Fatal WASM trap: unreachable executed",
                }
            )
            self.assertTrue(
                (art_err / "agent-monitor" / "franklin-escalations" / "LATEST-FRANKLIN-CLAUDE-PROMPT.md").is_file()
            )

            # CLI escalate-franklin works on demand
            custom_out = Path(tmp) / "manual-franklin-claude.md"
            rc_cli = monitor_cli.main(
                [
                    "escalate-franklin",
                    "--state-dir",
                    str(art_dir / "agent-monitor"),
                    "--cwd",
                    str(repo_dir),
                    "--output",
                    str(custom_out),
                    "--reason",
                    "Persistent tangent boolean crash",
                    "--force",
                ]
            )
            self.assertEqual(rc_cli, 0)
            self.assertTrue(custom_out.is_file())
            self.assertIn("Persistent tangent boolean crash", custom_out.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
