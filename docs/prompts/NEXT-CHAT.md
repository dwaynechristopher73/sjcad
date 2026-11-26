# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**`INFRA-BENCH-3` MERGED GREEN** on `main` `7014ddd`, PR #35) | **Base `main`:** clean `main` (`7014ddd` + close-out docs commit) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: Run **`@planner` Wave 2 Architecture & Brief Authoring** (`M3.4b`, `M3.4c`, `M3.4a-UI`, & Disjoint Early `M4` Tracks)

`INFRA-BENCH-3` is 100% complete and merged green on `main` (`7014ddd`, PR #35 CI Run [`45834117315`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45834117315) `SUCCESS`: `coverage` `2m46s` + `verify` `6m5s`, Layer 2 `27/27 PASS` on Ubuntu 24.04.5 LTS baselines `f0b7e60`, `@verifier` `PASS`; **`58/112` measured**, **Parity `42/79`**, **Lead `15/25`**, `419/419` Vitest, `13/13` Playwright E2E, `P-01` `162.8 ms`, `P-02` `74.8 ms` Worker, `P-09` `2,821.87 FPS`, `P-10`/`A-03` `814.35 FPS`, `P-11` `0.8 ms`, `P-17` `0` long tasks, `P-18` `0.265 MB` JS / `4.739 MB` WASM, `E-01` `100%`).

Act as **`@planner`** (Lead Architect & Planner, following `docs/prompts/02-planner-master.md`, ADR `012`, and `.agents/skills/prompt-optimization/SKILL.md`) on branch **`docs/plan-wave-2`** to plan **Wave 2 Multi-Team Mode** (completing Milestone 3 parity and starting Vertical Priority #1 Leathercraft/Surfacing):

1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/2026-11-26-infra-bench-3.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/012-multi-team-wave-architecture.md`, and `docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md` (reference template).
2. **Planning Deliverables:**
   - Review `MASTER-ROADMAP.md` remaining Milestone 3 slices (`M3.4b` global parameters/equations + timeline reorder `F-09` & `OR-05`, `M3.4c` hole/thread/draft/rib/advanced extents/split-scale-move/guide curves `F-01`/`F-10` & `OR-03`/`OR-04`, `M3.4a-UI` sketcher UI + project/text `S-03`) and Vertical Priority #1 **`M4`** headless tracks (`M4.1` NURBS surfacing `U-01`/`U-02`, `M4.2` developable unrolling & double-curved flattening `U-03`–`U-06`, `M4.3` leathercraft seam-allowance/gusset/nesting `L-02`–`L-05` in `packages/leather`).
   - Also evaluate whether `P-01` (`162.8 ms` measured vs `<= 2,500 ms` target) warrants an ADR `011` §3 ratchet note (without modifying `NORTH-STAR.md`) and confirm whether any pre-`M4` research spike is needed.
   - Author **`docs/prompts/waves/wave-2/WAVE-2-MANIFEST.md`** (with a strict pairwise **Disjoint File Ownership Matrix**, Coordinator-only shared state exclusions, and explicit Layer 1/2/3 + ADR `011` exit gates) plus bounded Gemini-optimized Track Briefs (`docs/prompts/waves/wave-2/track-*.md`, sized 40–65% context each).
3. **Close-Out:**
   - Verify `git diff main..HEAD -- docs/architecture/NORTH-STAR.md` is empty, merge `docs/plan-wave-2` via PR (confirming green CI), update `docs/handoffs/CURRENT-STATE.md` & `docs/handoffs/sessions/<YYYY-MM-DD>-plan-wave-2.md`, and advance **`docs/prompts/NEXT-CHAT.md`** directly to launching **Wave 2 Multi-Team Execution** (or the first bounded slice if any serial dependency requires a precursor).
