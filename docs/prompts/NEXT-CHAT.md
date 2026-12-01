# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 12 `v1.1.0` `100%` COMPLETE GREEN on `main` `ce248c2` + Wave 13 Plan `ADR 025` `docs/plan-wave-13` `@jay` `CERTIFIED PASS`** — `931/931` Vitest [`166` files], `32/32` E2E, `69/69` Layer 2 `01`–`15`, `Q-04 = 14.95 s`, `Q-02 = 89.05%` headless / `93.89%` Tier-A, `16`-shard `Q-01` `68,620` mutants, `E-02` 3-OS `100%`, `106/112` Scorecard [`25/25` Lead], **`P-18 = 494,768 B / 500,000 B`** [`5,232 B` reserve, `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js = 2,595 B`], 1 pending `INBOX` item scheduled in Stage 0) | **Base `main`:** clean `main` post-`docs/plan-wave-13` merge | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 13 (`v1.2.0` — `ADR 025`): Mandatory Stage 0 `P-18 <= 475,000 B` & CI Hygiene -> Phase 13A (`OR-15` || `OR-16` || `OR-14`) -> Phase 13B (`W13-APP-INTEGRATION`) -> Stage Close (`v1.2.0`)**

Act as the **Wave 13 Execution Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 025](../decisions/025-wave-13-v1-2-architecture.md), [`WAVE-13-MANIFEST.md`](./waves/wave-13/WAVE-13-MANIFEST.md), [R16](../research/R16-wave-13-hover-help-vm-verifier-and-shrink-advisor.md), [A9](../analysis/A9-wave-13-p18-headroom-and-v1-2-metrology.md) (**Brief `H9` `H9-T1..H9-T7`**), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), [ADR 023](../decisions/023-subagent-execution-and-task-compliance-monitor.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md` (absorb pending `packages/kernel/tests/sparse-linear-algebra.test.ts:917` in Stage 0 without weakening `S-06 <= 50 ms` or `< 50 ms` uninstrumented `verify`), `docs/decisions/025-wave-13-v1-2-architecture.md`, and `docs/prompts/waves/wave-13/WAVE-13-MANIFEST.md`.
   - **Workspace Isolation:** Verify `/home/dac/projects/sjcad` branch state before editing; if archival branch `feat/product-realism-belts-buckles-watches` is still checked out there, create clean isolated worktrees under `/tmp/` branched off `main` (e.g., `git worktree add -B chore/wave-13-seam-prep /tmp/sjcad-w13-stage0 main`). Never touch `/home/dac/projects/sjcad`.
   - **Immutable Locks:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM), `packages/app/handson/harness.ts` (`0.15` / `0.005`), `packages/app/pwa-sw-plugin.ts`, `wasm/**` (`occt-wasm@5.18.6-sjcad.1`), and `179e171`'s perf-only `{ trackRenderInfo?: boolean }` contract in `three-browser-vite-plugin.ts`.

2. **Execute Wave 13 in Strict Staged Order (Default: Mode A Native Mega-Swarm / `workspace: "share"` + Mandatory Dual `@jay` + `@hamilton` Brief `H9` Sign-Off on Every PR):**
   - **Stage 0 (Sequential Gate — MUST merge green to `main` BEFORE Phase 13A branches):**
     - Brief: [`docs/prompts/waves/wave-13/stage-0-p18-and-hygiene.md`](./waves/wave-13/stage-0-p18-and-hygiene.md) (`chore/wave-13-seam-prep`).
     - Reclaim `P-18` from `494,768 B` -> **`<= 475,000 B`** (target `<= 472,000 B`) across strictly `3` `.js` assets (`+0 B` WASM, `dist/sw.js <= 2,700 B`, `69/69` Layer 2 `0.0000%` drift), split `scripts/run-lint.mjs` `3 -> 4` groups (`Q-04 < 15 s`), and land `INBOX` `sparse-linear-algebra.test.ts:917` `SJCAD_COVERAGE=1` hygiene -> Dual `@jay` + `@hamilton` (`H9-T1`) + Layer 3 CI -> merge to `main`.
   - **Phase 13A (3 Parallel Pairwise-Disjoint Tracks off post-Stage-0 `main`, `A ∩ B = A ∩ C = B ∩ C = ∅`, ZERO shared root barrels):**
     - **Track A (`feat/wave-13-track-a`):** [`track-a-or15-offline-verifier.md`](./waves/wave-13/track-a-or15-offline-verifier.md) (`P-18 <= 475,800 B`, `H9-T1, H9-T2, H9-T3`).
     - **Track B (`feat/wave-13-track-b`):** [`track-b-or16-compensation-and-mold.md`](./waves/wave-13/track-b-or16-compensation-and-mold.md) (run mandatory Step 0 `transformWithHistory` anisotropic spike first; `P-18 <= 478,500 B`, `H9-T1, H9-T4`).
     - **Track C (`feat/wave-13-track-c`):** [`track-c-or14-hover-help.md`](./waves/wave-13/track-c-or14-hover-help.md) (100% static + live-DOM 9-tab gate + scoped atomic `01`–`15` header re-baseline proving `0.0000%` drift `y > 110 px`; `P-18 <= 481,500 B`, `H9-T1, H9-T5`).
     - Merge green in order **`Track A -> Track B -> Track C`** onto `main` after Dual `@jay` + `@hamilton` + Layer 3 CI.
   - **70% Context Checkpoint Rule (Zero Compaction):** If context reaches `60–65%` after merging Stage 0 + Phase 13A (or after Phase 13B Sub-Phase `13B-a`), stop cleanly without compacting, write a checkpoint handoff, update `CURRENT-STATE.md` and `NEXT-CHAT.md` to resume cleanly at Phase 13B Track D (`feat/wave-13-track-d`) or Stage Close (`chore/wave-13-close`).
   - **Phase 13B (Sole Integrator off post-13A `main`, built-in `13B-a`/`13B-b` checkpoint valve):**
     - **Track D (`feat/wave-13-track-d`):** [`track-d-app-integration-and-v1-2.md`](./waves/wave-13/track-d-app-integration-and-v1-2.md) (unified barrels, `WAVE13_KNOWLEDGE_LEAF_STUBS`, Worker/UI, `hover-help-v1.json` `OR-15`/`OR-16` sync, `16 -> 19` StrykerJS configs [`71 -> 79` modules], E2E, Layer 2 Script `16` `6/6 PROVED_FAIL`, **`P-18 <= 495,000 B`**, `H9-T1, H9-T5, H9-T6`) -> Dual `@jay` + `@hamilton` + Layer 3 CI -> merge to `main`.
   - **Stage Close (`chore/wave-13-close` -> tag `v1.2.0`):** Follow `WAVE-13-MANIFEST.md` §3.1 Merge 6 (`verify`, `Q-02`, `19`-shard `Q-01`, live 3-OS `E-02`, Layer 2 `01`–`16`, `bench --check-regression` vs `179e171`, uniform `1.1.0 -> 1.2.0` bump, `INBOX` processed, Dual `@jay` + `@hamilton` `H9-T7`, merge & cut annotated tag `v1.2.0`, advance `NEXT-CHAT.md`).
