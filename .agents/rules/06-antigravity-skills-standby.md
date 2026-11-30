---
trigger: always_on
---
# Antigravity Builtin Skills — Standby Deployment Matrix

> **Owner Directive (`2026-11-28`):** Keep all 15 Antigravity builtin skills on standby and deploy them proactively whenever they strengthen SJ Cad builds, audits, visual verification, or orchestration. For ready-to-run SJ Cad recipes and exact paths, load the progressive-disclosure skill **`.agents/skills/sjcad-power-tools/SKILL.md`**.

1. **Multi-Agent Orchestration & Code-Driven Pipelines:**
   - **Native Swarm (`native_swarm` + `swarm_pane` + `swarm_monitor`):** Default for interactive multi-role Wave Mode & Dual Build Gates (`@washington` / `@jay` / `@hamilton`); see `.agents/rules/05-swarm-preference.md`. Respect strict role guards: load `swarm_pane` **only** as coordinator of an active `/swarm`, and load `swarm_monitor` **only** inside the dedicated `monitor` worker.
   - **Dynamic Python Workflows (`run-workflow` -> `run_workflow` tool):** Use whenever orchestration is code-driven (fan-out over all 7 packages or 13 Golden Projects `LG-1..5`/`MG-1..5`/`HG-1..3`, multi-angle PR/metrology review pipelines with strict JSON `finish` schemas, stateful multi-turn reviewer/fixer loops, or mining prior failed `run_command` outputs via `await trajectory(...)`).
2. **Visual Intelligence & Custom Workbench UI:**
   - **Generative UI (`generative_ui`):** Deploy compact inline `<agent-embed>` widgets (`<= 450px`) or standalone side-pane HTML dashboards (using allowlisted gstatic Tailwind + host CSS variables) whenever interactive visuals clarify Scorecard (`SCORECARD.md`), `P-18` Brotli budgets, Hamilton tolerance/kerf/shrink stack-ups, or Wave File-Ownership DAGs better than static markdown.
   - **MCP Apps (`mcp-app-development`) & UI Plugin Navigation (`ui-plugin-navigation`):** Standby for building an SJ Cad side-pane/global MCP Workbench plugin (`~/.gemini/config/plugins/`) and surfacing one-click `[Label](sidecar://<sidecar-id>/<view-path>)` pills for any enabled, running UI plugin pane.
3. **Background Automation, Conversations & Platform Ops (Standby):**
   - **Scheduled Automations (`automation` / `/automation`):** Standby for owner-requested recurring cron sidecars (e.g., daily PR/CI/`INBOX.md` digests, weekly `npm audit` / Scorecard drift checks). Always confirm cadence/prompt interactively and **never** auto-enable (`[Open Automations Dashboard](sidecar://dashboard)`).
   - **Programmatic Conversations (`conversations`):** Standby for local `ConversationService` HTTP+JSON chat hygiene (tagging/pinning/archiving Wave chats or spawning Mode B parallel chats); never use it to replace `invoke_subagent` inside an active turn.
   - **Permissioned GitHub (`permissioned-github`):** Standby runbook (`-R dwaynechristopher73/sjcad`, HTTPS git, no piping `gh` output, `ask_custom_permission` grants) if a sandbox blocks Layer 3 `gh`/`git` CI operations.
   - **Platform Lifecycle (`plugin`, `agy-customizations`, `antigravity_guide`, `migrate-workflows`, `migrate-agent-settings`):** Standby for plugin inventory (`GetAllPlugins | jq`), Marketplace `<plugin-card>` suggestions, `.agents/` rules/skills/hooks maintenance, live Antigravity `.md` docs lookup, legacy workflow checks, and user-confirmed reversible migrations from other coding agents.
