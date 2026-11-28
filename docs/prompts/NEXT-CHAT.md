# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 9 `v1.0.0-rc.1` `100%` GREEN on `main` `c7b6cad` + Wave 10 Plan `ADR 020` `CERTIFIED PASS`** — `717/717` Vitest across `135` files, `29/29` E2E, `61/61` Layer 2 `01`–`13`, `97/112` Scorecard `97/97 PASS` [`72/79` parity, `24/25` lead], `P-18 = 483,325 B / 500,000 B` [`16,675 B` reserve, `3` `.js` assets] / `4,620,162 B` WASM / `dist/sw.js = 2,353 B`, **0 Stage 0 Seam Prep required**, INBOX empty) | **Base `main`:** clean `main` post-`docs/plan-wave-10` merge | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 10 (`Configurations & Design Tables G-11 #1 / OR-05 + S-06 1,000-Var Sparse Promotion 80/25/7 + 13 Golden Projects Acceptance`) — Staged Mode A Mega-Swarm**

Act as the **Wave 10 Execution Coordinator** following [ADR 020](../decisions/020-wave-10-golden-projects-configurations-and-s06.md), [WAVE-10-MANIFEST.md](./waves/wave-10/WAVE-10-MANIFEST.md), [A6](../analysis/A6-wave-10-p18-headroom-memory-and-golden-metrology.md) (§5 Brief `H6`), [R13](../research/R13-wave-10-golden-projects-configurations-and-s06.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads:**
   - `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/decisions/020-wave-10-golden-projects-configurations-and-s06.md`, `docs/prompts/waves/wave-10/WAVE-10-MANIFEST.md`, and `docs/analysis/A6-wave-10-p18-headroom-memory-and-golden-metrology.md` (§5 Brief `H6`).
2. **Hard Invariants Across Every Wave 10 PR (Zero Exceptions):**
   - `docs/architecture/NORTH-STAR.md` and `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM, static Brotli `q=11`) are **100% immutable**. Strictly `3` `.js` assets, `0` WASM rebuild (`4,620,162 B`), `dist/sw.js < 5,000 B`, `0` new npm dependencies, `P-13 = 0`, `P-17 = 0`, `0` skipped tests, `0` weakened tolerances.
   - **Mandatory Dual Build-Gate Sign-Off:** NO Wave 10 PR merges without **BOTH** `@jay-verifier` (`CERTIFIED PASS`, strict disjoint ownership & Layer 3 CI green) **AND** `@hamilton-analyst` (Pillar 3 Brief `H6` `METROLOGY & CONVERSION CERTIFIED PASS`).
   - **70% Hard Context Ceiling:** Checkpoint cleanly (using Track C's `10B-a`/`10B-b` valve if needed) rather than compacting.
3. **Staged Mode A Mega-Swarm Execution (`NO Stage 0 Seam Prep needed`):**
   - **Phase 10A (Parallel Disjoint Core — `A ∩ B = ∅`, ZERO cross-track compile deps):** Spawn `washington-track-a` ([track-a-kernel-configs-and-s06.md](./waves/wave-10/track-a-kernel-configs-and-s06.md), `feat/wave-10-track-a`, `cad.worker <= 290,500 B`) and `washington-track-b` ([track-b-golden-projects-core.md](./waves/wave-10/track-b-golden-projects-core.md), `feat/wave-10-track-b`, `+0 B` test-only) concurrently in `workspace: "share"` worktrees off clean `main` -> Dual `@jay` + `@hamilton` Brief `H6` PASS + green Layer 3 CI -> merge `Track A -> Track B` onto `main`.
   - **Phase 10B (Sole Batch Export, UI, E2E & Atomic Layer 2 Integrator):** Branch `washington-track-c` ([track-c-batch-export-ui-and-golden-e2e.md](./waves/wave-10/track-c-batch-export-ui-and-golden-e2e.md), `feat/wave-10-track-c`) in `workspace: "share"` off post-10A `main` -> callback-based `configuration-batch-export.ts` (`createDeterministicZip`, `0` cycles), 31-size `LG-1` & `MG-4` batch tests, 2 Worker RPCs, lean `StudioDrawer` Tabs 1 & 4 UI, `w10-golden-projects.spec.ts`, Script `14`, and ONE atomic `{07,14}` Layer 2 golden commit (`01`–`06` & `08`–`13` `0.0000%` untouched, `PROVED_FAIL`), holding **`cad.worker <= 292,500 B`**, **`index <= 179,500 B`**, **`P-18 <= 494,000 B`** (triggering `W10-R1..R3` ONLY if `> 492,500 B`) -> Dual `@jay` + `@hamilton` Brief `H6` PASS + green Layer 3 CI -> merge onto `main`.
   - **Stage Close (`chore/wave-10-close`):** Run full desktop `npm run verify`, `npm run test:coverage`, desktop `npm run bench -- --check-regression` (`S-06 PASS`, `98/112` measured, `73/80` parity), desktop Layer 2 `01`–`14` PASS, optional cached desktop `MG-5` Voron 2.4 run, amend `ADR 011` §8 (`S-06` promoted `80/25/7`), refresh `SCORECARD.md`/`CURRENT-STATE.md`/`MASTER-ROADMAP.md`, obtain Dual `@jay` + `@hamilton` Brief `H6` PASS, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 11** (`98 -> 105/112` 100% Non-Gap Closure -> `v1.0.0` GA).
