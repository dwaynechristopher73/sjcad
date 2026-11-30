# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 12 Planning `ADR 022` COMPLETE & `@jay` `CERTIFIED PASS` on clean `v1.0.0` `main` (`670e598` + `docs/plan-wave-12` merge)** — `815/815` Vitest across `150` files, `30/30` E2E, `64/64` Layer 2 `01`–`14`, `0` ESLint warnings, `Q-02` `88.73%` / `93.83%`, `Q-01` `62,281` mutants `0` runtime errors, `E-02` `25/25` Lead Score `100%`, `106/112` Scorecard, `P-18 = 491,492 B / 500,000 B` [`8,508 B` reserve, `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js = 2,353 B`]) | **Base `main`:** clean `main` post-`docs/plan-wave-12` merge | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 12 (`v1.1.0`) — Pre-Wave Hygiene + Mandatory Stage 0 `P-18` Reclamation -> Phase 12A (`A || B || C`) -> Phase 12B (`Track D`) -> Stage Close (`v1.1.0`)**

Act as the **Wave 12 Execution Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 022](../decisions/022-wave-12-v1-1-architecture.md), [`docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md`](./waves/wave-12/WAVE-12-MANIFEST.md), [R15](../research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md), [A8](../analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md) (**Brief `H8` `H8-T1..H8-T8`**), [ADR 009](../decisions/009-live-browser-and-ci-verification.md), [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/decisions/022-wave-12-v1-1-architecture.md`, and `docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md`.
   - **Workspace Preservation:** `/home/dac/projects/sjcad` still holds side-track branch `feat/product-realism-belts-buckles-watches` (`43eafd7`) + uncommitted Madison Monitor (`ADR 023`) files. Execute all Wave 12 work strictly in clean isolated worktrees branched off `main` (never clobbering `/home/dac/projects/sjcad` until Pre-Wave Hygiene `PR-H2` commits Madison cleanly).

2. **Pre-Wave Hygiene Gate (`+0 B` JS Fast-Track PRs — Run First Before Branching Stage 0 / Phase 12A):**
   - **`PR-H1` (Docs, `+0 B`):** Rebase & merge open `PR #90` (`OR-14`) + `PR #91` (`OR-15`/`OR-16`) onto `main`.
   - **`PR-H2` (Agent Tooling, `+0 B`):** Consolidate `PR #96` + `PR #97` (reconciling `.agents/rules/05-swarm-preference.md`) + uncommitted Madison Monitor renumbered to **`ADR 023`** (`0` `__pycache__/*.pyc`; add `__pycache__/` to `.gitignore`).
   - **`PR-H3` (Standalone Rebase `PR #94`, `+0 B`):** Rebase `feat/platform-science-manual` onto `main`, renumbering `ADR 021 -> ADR 024` and `OR-15 -> OR-18`, coordinating its single `packages/app/pwa-sw-plugin.ts` precache edit cleanly with Stage 0.

3. **Mandatory Stage 0 Gate — `W12-STAGE0-P18-RECLAMATION` (`chore/wave-12-seam-prep`):**
   - Execute [`docs/prompts/waves/wave-12/stage-0-p18-reclamation.md`](./waves/wave-12/stage-0-p18-reclamation.md) (`W12-R2` + `W12-R5a` `knowledge-pack-vite-plugin.ts` + `'.json'` in `pwa-sw-plugin.ts:14` + `main.ts` `GLYPH_TABLE` hydration + `W12-R3` + `W12-R4` + conditional `W12-R1`).
   - **Hard Gate (`NO-GO` for Phase 12A until merged):** `P-18 <= 468,000 B` (target `<= 465,000 B`, strictly `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js <= 3,000 B`), `64/64` Layer 2 `0.0000%` drift, Layer 3 CI green, and **Dual `@jay` (`CERTIFIED PASS`) + `@hamilton` (`H8-T1` `METROLOGY & CONVERSION CERTIFIED PASS`)** -> merge to `main`.

4. **Phase 12A — 3 Pairwise-Disjoint Parallel Headless Tracks (`A ∩ B = A ∩ C = B ∩ C = ∅`, branched off post-Stage-0 `main`):**
   - **Track A (`feat/wave-12-track-a`):** [`track-a-product-realism-core.md`](./waves/wave-12/track-a-product-realism-core.md) (`<= 470,000 B`, `R14b`, `H8-T1`, `H8-T2`).
   - **Track B (`feat/wave-12-track-b`):** [`track-b-leather-knowledge-and-cam.md`](./waves/wave-12/track-b-leather-knowledge-and-cam.md) (`<= 470,000 B`, `docs/knowledge/**`, `OR-17`, `W12-R5b`, zero-circular-dep `@sjcad/interchange` CAM/DST + tonnage unit bridge, `13 -> 16` StrykerJS shards `>= 50%` per-file, `H8-T1`, `H8-T3..T5`).
   - **Track C (`feat/wave-12-track-c`):** [`track-c-corpus-remediation.md`](./waves/wave-12/track-c-corpus-remediation.md) (`<= 471,200 B`, strictly `packages/kernel/**`, `+0 B` WASM, `H8-T1`, `H8-T7`).
   - Obtain **Dual `@jay` + `@hamilton` Brief `H8` Sign-Off** & green Layer 3 CI on all 3 tracks and merge **`Track A -> Track B -> Track C`** onto `main`. *(Checkpoint cleanly at 70% context if needed — never compact!)*

5. **Phase 12B — Sole Integrator (`feat/wave-12-track-d`, off post-12A `main`) -> Stage Close (`chore/wave-12-close` -> tag `v1.1.0`):**
   - Execute [`track-d-app-integration-and-v1-1.md`](./waves/wave-12/track-d-app-integration-and-v1-1.md) (`<= 495,000 B`, unified root barrels + `smoke.test.ts`, `cad.worker.ts:1182` `packed.transferables` fix, Realism & `OR-17` UI/viewport, E2E, Layer 2 Script `15` `PROVED_FAIL` + atomic golden commit, `12B-a`/`12B-b` 70% checkpoint valve, Dual `@jay` + `@hamilton` `H8-T1, H8-T5, H8-T6`).
   - Close Wave 12 per `WAVE-12-MANIFEST.md` §3.1 (`chore/wave-12-close`: uncontended desktop `verify`, `Q-02`, `16`-shard `Q-01`, live 3-OS `E-02`, cached `F-02`/`X-05` replay, Layer 2 `01`–`15`, `bench --check-regression` vs `552efaf`, uniform `1.0.0 -> 1.1.0` bump, Dual `@jay` + `@hamilton` `H8-T8` Sign-Off, merge & tag **`v1.1.0`**).
