# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 3 Plan + Seam Prep 100% MERGED GREEN** on `main` `72c2e4c`, PRs #43–#44) | **Base `main`:** clean `main` (`72c2e4c` + close-out docs commit) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: Execute **Wave 3 Multi-Team Mega-Swarm** (`M3.4c-DOC` `F-01` Milestone 3 Close + `M4.1` NURBS Surfacing + `M4.4` Laser/Plotter/HPGL + `M4-UI`)

Wave 3 Planning (PR #43 `c38797c`, CI [`45870521425`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45870521425), independent `plan-verifier` `PASS` 6/6 gates) and the Pre-Wave UI Seam Prep (PR #44 `72c2e4c`, CI [`45873376048`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45873376048), Layer 2 `01`–`06` `32/32 PASS`) are **100% merged green on `main` (`72c2e4c`)**. All 4 pairwise-disjoint Wave 3 tracks can branch immediately on Turn 1.

Act as the **Wave 3 Mega-Swarm Execution Coordinator** using **Mode A — Native Mega-Swarm** (per `.agents/rules/05-swarm-preference.md`, ADR `012`, & `swarm_pane` skill) off verified green `main` (`72c2e4c`+):

1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/prompts/waves/wave-3/WAVE-3-MANIFEST.md`, and `/home/dac/.gemini/antigravity/builtin/skills/swarm_pane/SKILL.md`.
2. **Launch Turn-1 Mega-Swarm (4 Disjoint Builders in `workspace: "share"`):**
   - Set Swarm title `"Wave 3: M3 Close, M4.1 Surfacing, M4.4 & M4-UI"`, write `.system_generated/swarm/plan.json`, and spawn all 4 builders concurrently in isolated `workspace: "share"` worktrees off `main`:
     - **`builder-track-a` (`feat/wave-3-track-a`):** Execute `docs/prompts/waves/wave-3/track-a-m3-4c-doc-wiring.md` (`M3.4c-DOC`, closes Milestone 3 — `F-01` `[value=100]` + 50-feature parametric part, `OR-03`/`OR-04`, `E-04`, `F-07`/`F-08`, `K-11`, `P-13`).
     - **`builder-track-b` (`feat/wave-3-track-b`):** Execute `docs/prompts/waves/wave-3/track-b-m4-1-nurbs-surfacing.md` (`M4.1` — ADR `006` `occt.offset()` spike, NURBS surfacing core, sketch splines + `G2` leaving `sketch-schema.ts` untouched, `S-02 [value=21]`, `S-03 [value=100]`, `U-01`, all 5 `U-02 [value=5]` analysis tools incl. `OR-03` draft map, `S-06` disposition, `P-13`).
     - **`builder-track-c` (`feat/wave-3-track-c`):** Execute `docs/prompts/waves/wave-3/track-c-m4-4-hpgl-and-clicker-die.md` (`M4.4` — HPGL/PLT `40 plu/mm`, drag/tangential knife kinematics `X-14`/`C-10`, Zero-Fabrication clicker-die press envelope & `20-ton`/`40-ton` Herman Schwabe batch tonnage `OR-02`/`OR-11`, `LG-1`..`LG-5` acyclic validation).
     - **`builder-track-d` (`feat/wave-3-track-d` — SOLE `packages/app/**` UI-touching track):** Execute `docs/prompts/waves/wave-3/track-d-m4-ui-studio-and-params.md` (`M4-UI` consuming `main`-only APIs, Single-Side Worker Import Guard for `P-18 <= 0.500 MB` & `P-17 = 0`, `INSPECT`-tab drawers preserving `01`–`06` goldens byte-identical, E2E `E-05`, and ADR `013` Layer 2 `07-m4-studio-params-export` `5/5 PROVED_FAIL` + full-size primary-model golden inspection + `01`–`07` `37/37 PASS`).
   - Enforce the **Coordinator-Only Shared State Rule** and strict Disjoint File Ownership (`∩ = ∅`) from `WAVE-3-MANIFEST.md` §2.
3. **Independent Verification & Ordered Merge (`D -> C -> A -> B`):**
   - Spawn independent **`verifier`** (`workspace: "inherit"`) to audit every track PR against ADR `009`/`011`/`012`/`013` (Disjoint Ownership diff check, Layer 1 `npm run verify`, Track D Layer 2 full-size PNG inspection & `01`–`07` `37/37 PASS`, Layer 3 GitHub Actions CI green).
   - Merge CI-green PRs in exact `WAVE-3-MANIFEST.md` §3 order: **Track D -> Track C -> Track A -> Track B**.
4. **Wave-3 Close (`chore/wave-3-close`) & Canonical Stream Advance:**
   - Wire Coordinator-only barrel re-exports (`packages/kernel/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/interchange/src/index.ts`), run full `npm run verify` + `npm run test:coverage` + `npm run bench` (auto-ingesting `F-01`, `S-02`, `S-03`, `U-01`, `U-02`, `X-14`, `C-10` into `docs/benchmarks/SCORECARD.md`), review ADR `011` §9 Declared Gaps for Milestone 3 & Milestone 4 core close, merge `chore/wave-3-close` CI-green, update `CURRENT-STATE.md` / `MASTER-ROADMAP.md` / `2026-11-26-wave-3-close.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 4 Planning (`INFRA-WASM-1` `P-07 <= 500 ms` + `M5.1` Assemblies + `M4.1`/`M3.4c`/`M4.4` UI Integration)**.
   - **70% Context Ceiling:** If approaching 70% context before `chore/wave-3-close` finishes, stop starting new work, leave every merged PR green on `main`, write a clean checkpoint handoff, and point `docs/prompts/NEXT-CHAT.md` to the exact remaining track(s) or `chore/wave-3-close`.
