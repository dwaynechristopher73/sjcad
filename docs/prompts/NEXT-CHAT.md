# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 17 `v1.6.0` `100%` COMPLETE GREEN on `main` (`dffa67e` + `chore/wave-17-close`, annotated tag `v1.6.0`)** — `P-18 = 488,933 B <= 490,000 B` Target [`11,067 B` reserve across `3` `.js` assets, `4,625,179 B` WASM `5.18.6-sjcad.2` `+0 B`, `dist/sw.js = 2,717 B`], **`87 / 87` live 2-vCPU CI `Q-01` shards `100%` PASS** [`47598518083`: `0` timeouts, `0` desktop fallbacks, `0` `RuntimeError`s, `81,324` mutants, `@sjcad/kernel 60.71%`, `@sjcad/interchange 47.28%`, combined `47.04%`], **`D-02` (`G-08`) CLOSED & PROMOTED `81/25/6`** [`1e-5 mm <= 1e-4 mm`], **`107 / 112` Scorecard** [`79/81` Parity, `25/25` Lead `100%`, `F-02 = 97.57%`, `X-05 = 97.60%`, `P-07 = 455.228 ms <= 475 ms`, `25/25` desktop regression PASS vs `v1.5.0` `71badc2`], `E-02` 3-OS PASS [`47598520629` @ `dffa67e`], `OR-18` `60` `EQ-*` `"1.6.0"`, `1,101/1,101` Vitest [`187` files], `45/45` E2E, `91/91` Layer 2 `01`–`20`, `Q-04 = 10.52 s`, `Q-02 = 89.78%` / `94.06%`, `INBOX.md` empty) | **Base `main`:** clean `main` at annotated tag **`v1.6.0`** | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Plan Wave 18 (`docs/plan-wave-18` -> `v1.7.0`) — Founding Fathers Advisory Swarm**

Act as the **Wave 18 Planning Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 029](../decisions/029-wave-17-v1-6-architecture.md), [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md) (amended **`81/25/6`**), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), [ADR 023](../decisions/023-subagent-execution-and-task-compliance-monitor.md), [ADR 024](../decisions/024-platform-science-manual-and-calculation-audit.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/benchmarks/SCORECARD.md` (`107/112`, `81/25/6`), `docs/handoffs/sessions/2026-12-05-wave-17-close.md`, `docs/decisions/029-wave-17-v1-6-architecture.md`, and `docs/roadmap/MASTER-ROADMAP.md`.
   - **Workspace Isolation:** Leave `/home/dac/projects/sjcad` untouched if archival `feat/product-realism-belts-buckles-watches` is still checked out there; create isolated worktree `/tmp/sjcad-plan-wave-18` on branch `docs/plan-wave-18` off `origin/main` (`v1.6.0`).
   - **Node/npm Path:** `node` (`v26.13.1`) and `npm` live in `/home/dac/.local/bin` (`export PATH="/home/dac/.local/bin:$PATH"`).
   - **Immutable Locks:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM static Brotli `q=11`), `packages/app/handson/harness.ts` (`0.15` / `0.005`), `packages/app/pwa-sw-plugin.ts`, and commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts`.

2. **Convene Founding Fathers Advisory Swarm (`@franklin`, `@hamilton`, `@adams`, `@jay`):**
   - **`@franklin` (`docs/research/R21-wave-18-v1-7-scope.md`):**
     1. **Flagship Candidate Trade-Off (`v1.7.0`):** Compare top daily-shop vertical candidates grounded in `OWNER-INPUTS.md`, `docs/knowledge/**`, and `ADR 011`: (A) **`H-07` / `G-09` Turning & Swiss-Type 2-Axis Lathe CAM** (OD/ID roughing, grooving, threading, parting, Fanuc/Haas/LinuxCNC lathe G-code + FK back-plot for watch arbors/pinions/screws), (B) **Leathercraft Multi-Layer `LeatherLayerStackV2` & Curvature-Compensated Stitching/Lacing (`docs/knowledge/**`)**, or (C) **`D-02` Phase 2** (GD&T feature-control frames, datum triangles, multi-sheet PDF, centermarks/hole tables). Recommend ONE primary flagship with exact pure-TS + OCCT math, `OR-18` `EQ-*` additions, and zero-bloat architecture.
     2. **External Corpus Parity (`F-02` `97.57% -> >= 98.0%` & `X-05` `97.60% -> >= 98.0%`):** Evaluate remaining `42` `F-02` failures (`1e-5` locked) and whether lean `INFRA-WASM-3` (`BRepBndLib::AddOptimal` / solid-only BBox / untrimmed STEP face repair for `00000436` `Piston` while keeping `00000754` guarded) is warranted in Wave 18 or deferred.
     3. **`Q-01` CI Margin & Upward Floor Ratchets:** Specify proactive split of `interchange-verify-laser` (`45.30 min` Stryker / `45.58 min` total job on `47598518083`, plus evaluate `interchange-verify-3d-comp` at `42.33 min`, `87 -> 88/89` shards + update `summarize` job name `"Merge 85 Shards"` -> `"Merge 88/89 Shards"`) and upward-only `ADR 013` floor ratchets (`@sjcad/kernel 58->60%`, `@sjcad/interchange 36->45%`, `@sjcad/leather 36->40%`, `@sjcad/assembly 59->61%`, `@sjcad/cam 25->28%`).
   - **`@hamilton` (`docs/analysis/A14-wave-18-p18-headroom-and-v1-7-metrology.md`):**
     - Audit `P-18` headroom from **`488,933 B / 500,000 B`** (`11,067 B` reserve across `3` `.js` assets; `4,625,179 B` WASM; `dist/sw.js = 2,717 B`) and issue a binary **Stage 0 `P-18` Reclamation Verdict** (identify concrete `W18-R*` levers if a UI-bearing flagship requires `<= 475,000 B` runway).
     - Audit `P-07` (`455.228 ms <= 475 ms` watch / `<= 500 ms` hard), `Q-04` (`10.52 s < 11.8 s`, `6` groups), `88`-shard `Q-01` peak CI duration (`<= 42.5 min`), and author binding **Brief `H14` (`H14-T1..H14-T6`)** metrology & physical conversion sign-off gates.
   - **`@adams`:** Synthesize `R21` + `A14` into **`docs/decisions/030-wave-18-v1-7-architecture.md`**, **`docs/prompts/waves/wave-18/WAVE-18-MANIFEST.md`** (provably pairwise-disjoint file ownership matrix `A ∩ B = A ∩ C = B ∩ C = ∅`), and Gemini-optimized Stage/Track Briefs (`docs/prompts/waves/wave-18/*.md`).
   - **`@jay`:** Independently audit `R21`, `A14`, `ADR 030`, `WAVE-18-MANIFEST.md`, and every Brief for zero file overlap, zero weakened tolerances, immutable locks, and issue **`CERTIFIED PASS`**.

3. **Close Planning Session:** Commit & merge `docs/plan-wave-18` via PR (green CI + `@jay` `CERTIFIED PASS`), update `docs/handoffs/CURRENT-STATE.md` & `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-plan.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Execute Wave 18 (`v1.7.0`)**.
