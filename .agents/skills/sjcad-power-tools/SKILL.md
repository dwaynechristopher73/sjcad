---
name: sjcad-power-tools
description: SJ Cad operational playbook for deploying all 15 Antigravity builtin skills (Swarm channels/monitor/timeline, run_workflow Python fan-out pipelines, Generative UI dashboards, MCP Apps, Automations, Conversations API, and GitHub/Plugin ops) on SJ Cad builds, audits, and verification gates.
---

# SJ Cad Power Tools — Antigravity Builtin Skills Playbook

Use this playbook to deploy Antigravity's 15 builtin skills cleanly inside SJ Cad while preserving all SJ Cad invariants (6-package headless separation, `P-18 <= 500,000 B`, Dual `@jay` + `@hamilton` Sign-Off, Zero-Compaction 70% ceiling, and Single Canonical Prompt Stream).

## 1. Standby Skill Inventory (15/15 Ready)

| # | Skill | Builtin Path | SJ Cad Activation Trigger | Strict Guardrail |
|---|---|---|---|---|
| 1 | `native_swarm` (`swarm`) | `/home/dac/.gemini/antigravity/builtin/skills/native_swarm/SKILL.md` | Multi-track Wave Mode (`ADR 012`), parallel Founding Fathers roles | Only call `swarm` tool inside `/swarm` or active swarm |
| 2 | `swarm_pane` | `/home/dac/.gemini/antigravity/builtin/skills/swarm_pane/SKILL.md` | Swarm UI `plan.json` Overview + Layer 2 Playwright Screenshot Timeline | Load **only** as coordinator of an active `/swarm` |
| 3 | `swarm_monitor` | `/home/dac/.gemini/antigravity/builtin/skills/swarm_monitor/SKILL.md` | Dedicated `monitor` worker preventing deadlocks/silent quota stalls | Load **only** inside the `monitor` worker; post `[done]` at close |
| 4 | `run-workflow` | `/home/dac/.gemini/antigravity/builtin/skills/run-workflow/SKILL.md` | Deterministic Python fan-out/pipelines (`parallel`, `pipeline`, `trajectory`) | Never use for a single subagent task; always enforce JSON `schema` |
| 5 | `generative_ui` | `/home/dac/.gemini/antigravity/builtin/skills/generative_ui/SKILL.md` | Interactive Scorecard, `P-18` bundle, Hamilton metrology, Wave DAG visuals | `<= 450px` for inline `<agent-embed>`; no `100vh`/`h-screen` inline |
| 6 | `mcp-app-development` | `/home/dac/.gemini/antigravity/builtin/skills/mcp-app-development/SKILL.md` | Building/packaging an SJ Cad side-pane/global MCP Workbench plugin | Single-file HTML (`ui://`, `text/html;profile=mcp-app`); eager persistence |
| 7 | `ui-plugin-navigation` | `/home/dac/.gemini/antigravity/builtin/skills/ui-plugin-navigation/SKILL.md` | Surfacing `[Label](sidecar://<id>/<path>)` pills for running UI plugins | Only emit pills for enabled & running `AUX_PANE` sidecars |
| 8 | `automation` | `/home/dac/.gemini/antigravity/builtin/skills/automation/SKILL.md` | User-requested recurring cron digests (CI, `INBOX.md`, `npm audit`) | Never auto-enable; always direct user to `sidecar://dashboard` |
| 9 | `conversations` | `/home/dac/.gemini/antigravity/builtin/skills/conversations/SKILL.md` | Tagging/pinning/archiving Wave chats or spawning Mode B track chats | Never use instead of `invoke_subagent` inside an active turn |
| 10 | `permissioned-github` | `/home/dac/.gemini/antigravity/builtin/skills/permissioned-github/SKILL.md` | Fallback when sandboxed `gh`/`git` commands require explicit grants | Always pass `-R dwaynechristopher73/sjcad`; never pipe `gh` in sandbox |
| 11 | `plugin` | `/home/dac/.gemini/antigravity/builtin/skills/plugin/SKILL.md` | Plugin inventory (`GetAllPlugins \| jq`), Marketplace cards, local plugins | Never edit `config.json` manually; key links on install `dir` |
| 12 | `agy-customizations` | `/home/dac/.gemini/antigravity/builtin/skills/agy-customizations/SKILL.md` | Authoring `.agents/{rules,skills,agents}`, `hooks.json`, `skills.json` | Keep `always_on` rules lean (`<= 24 KB`); put recipes in skills |
| 13 | `antigravity_guide` | `/home/dac/.gemini/antigravity/builtin/skills/antigravity_guide/SKILL.md` | Looking up Antigravity CLI/IDE/App/SDK/Hooks/Sandbox docs (`.md` mirrors) | Fetch `.md` mirror URLs from sitemap for latest platform features |
| 14 | `migrate-workflows` | `/home/dac/.gemini/antigravity/builtin/skills/migrate-workflows/SKILL.md` | Auditing/converting any legacy `.agents/workflows/*.md` to modern skills | Never overwrite existing `SKILL.md`; archive legacy as `.md.bak` |
| 15 | `migrate-agent-settings` | `/home/dac/.gemini/antigravity/builtin/skills/migrate-agent-settings/SKILL.md` | Reversible import of Claude Code / Codex / Cursor / Gemini CLI configs | Never write before explicit user confirmation; never print secrets |

---

## 2. Ready-to-Run SJ Cad Recipes

### Recipe A — `run_workflow`: 7-Package Boundary & Metrology Fan-Out Audit
Use `run_workflow` when you need deterministic structured JSON findings across all 7 SJ Cad packages (`kernel`, `interchange`, `leather`, `horology`, `assembly`, `cam`, `app`) or all 13 Golden Projects (`LG-1..5`, `MG-1..5`, `HG-1..3`) without spawning an interactive Swarm:

```python
PACKAGES = ["kernel", "interchange", "leather", "horology", "assembly", "cam", "app"]
SCHEMA = {
    "type": "object",
    "properties": {
        "pkg": {"type": "string"},
        "status": {"type": "string", "enum": ["PASS", "WARN", "FAIL"]},
        "findings": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["pkg", "status", "findings"],
}

phase("7-Package Compliance Fan-Out")
results = await parallel(
    PACKAGES,
    lambda pkg: agent(
        f"Audit packages/{pkg} against SJ Cad invariants (headless separation, zero .skip/.only, "
        f"leak-free WASM handles, profile tolerances). Return concise JSON findings.",
        schema=SCHEMA,
        type_name="research",
        role=f"Audit @sjcad/{pkg}",
        model="flash",
    ),
)
for r in results:
    log(f"@sjcad/{r['pkg']}: {r['status']} ({len(r['findings'])} findings)")
```

### Recipe B — `run_workflow`: Trajectory Failure Miner (Zero-Rerun Diagnostics)
Mine failed `run_command` outputs from earlier in the current conversation without re-running expensive Playwright or Vitest suites:

```python
phase("Mine Failed Commands")
steps = await trajectory(tools=["run_command"], last=25)
failed = [f"Step {s.index} ({s.args.get('toolSummary', '')}):\n{(s.output or '')[-4000:]}"
          for s in steps if s.status == "ERROR" or "FAIL" in (s.output or "")]
log(f"Captured {len(failed)} failing command outputs")
if failed:
    summary = await agent(
        "Group these SJ Cad command failures by root cause (file:line) and rank fixes:\n\n" + "\n---\n".join(failed),
        schema={"type": "string"},
        type_name="research",
        role="Failure Root-Cause Triage",
    )
    print(summary)
```

### Recipe C — Native Swarm Wave Launch Pattern (`native_swarm` + `swarm_pane` + `swarm_monitor`)
Only inside an active `/swarm` session:
1. Read `swarm_pane/SKILL.md` first, set `swarm{action:"title", title:"Wave N — <goal>"}`.
2. For large waves (`>= 8` workers), create channels (`#track-a`, `#track-b`, `#qa`) via `swarm{action:"channel", op:"create", ...}`.
3. Spawn `washington-track-*` with `workspace: "share"` (isolated Git worktree), `jay-verifier` + `hamilton-analyst` with `workspace: "inherit"`, and `monitor` (`brief: "You are this swarm's stall monitor. Load the swarm_monitor skill and follow it. Post only to break a stall."`).
4. Write `<appData>/brain/<conversation-id>/.system_generated/swarm/plan.json` grouping `threads` by deliverable outcome.
5. On UI-touching Layer 2 Playwright tracks, instruct workers to save key before/after PNGs into their own `<appData>/brain/<conversation-id>/` and post `Screenshot: <abs-path> | <what changed, <= 10 words>`.
6. At close-out, post `[done] <summary>` (with no `@`) so `monitor` goes dormant, and always merge/land `workspace: "share"` branches before `kill`.

### Recipe D — `generative_ui`: Inline Scorecard / `P-18` / Metrology Widget
When reporting Wave Close metrics, `P-18` Brotli headroom (`<= 500,000 B`), or Hamilton's kerf/shrink/tolerance stack-ups:
- Write a self-contained `.html` artifact using `write_file` with `ArtifactMetadata: {UserFacing: true, RequestFeedback: false, Summary: "..."}`.
- Include `<script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>`.
- Use semantic tokens (`bg-transparent`, `text-[var(--foreground)]`, `border-[var(--card-border)]`, `--chart-1..6`) with zero `:root` overrides and zero `h-screen`/`100vh` on inline widgets.
- Keep inline `<agent-embed src="file:///..."></agent-embed>` height `<= 450px`; use a standalone side-pane artifact for wide multi-tab Scorecard explorers.

### Recipe E — `conversations`: Tag & Organize Wave Sessions
```bash
curl -sS -X POST "http://${ANTIGRAVITY_LS_ADDRESS}/product.v1.ConversationService/UpdateConversation" \
  -H "Content-Type: application/json" \
  -H "Connect-Protocol-Version: 1" \
  -H "x-antigravity-csrf-token: ${ANTIGRAVITY_CSRF_TOKEN}" \
  -d '{"conversationId": "'"${ANTIGRAVITY_CONVERSATION_ID}"'", "annotations": {"tags": ["sjcad", "wave-10"], "pinned": true}}'
```

### Recipe F — `mcp-app-development`: Standby SJ Cad Workbench Side-Pane App
When the owner wants a live persistent side-pane dashboard for SJ Cad (`SCORECARD.md`, `P-18` budget gauge, Wave track status, Layer 2 golden gallery, Hamilton shop calibration table):
- Package as a local plugin under `~/.gemini/config/plugins/sjcad-workbench/` with `plugin.json` + `mcp_config.json`.
- Expose an MCP resource `ui://sjcad/workbench.html` (`mime_type: "text/html;profile=mcp-app"`) and a tool with `_meta["com.google.antigravity/ui"].entrypoints` (`aux_pane` + `global`), bundled single-file via `@modelcontextprotocol/ext-apps`, using `com.google.antigravity/toggle-aux-pane` to jump straight to any failing test or ADR file.
