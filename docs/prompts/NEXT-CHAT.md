# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 14 Phase 14A `100%` COMPLETE & MERGED GREEN on `main` `0358eb1`** — PR #132 `efacdb0` [`E-01` CI blocker + `5.5000 mm` crease-shift fix, `7m16s`/`15m1s`], PR #129 `ea875d1` [Track A `OR-18` `54` `EQ-*` + `Q-04` `5`-group `11.085 s` + `Q-01` `26`-shard `15 s`, `11m50s`/`20m16s`], PR #131 `912b88b` [Track B `F-02` `96.00%` `+46` & `X-05` `97.40%` `4` crashes, `-82 B` `P-18`, `7m11s`/`21m41s`], PR #130 `0358eb1` [Track C pure-TS `exploded-view.ts` `100.00%` lines & **`83.95%` Stryker kill rate**, `11m43s`/`16m19s`], all 4 PRs Dual `@jay` + `@hamilton` `H10-T1..T4` Certified; **`INBOX.md` EMPTY**; **`P-18 <= 492,670 B / 500,000 B`** across `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js = 2,717 B`) | **Base `main`:** clean `main` post-`chore/wave-14-14a-checkpoint` merge (`0358eb1`+) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 14 Phase 14B Track D (`W14-APP-INTEGRATION`, `feat/wave-14-track-d`) -> Stage Close (`chore/wave-14-close` -> tag `v1.3.0`)**

Act as the **Wave 14 Phase 14B Execution Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 026](../decisions/026-wave-14-v1-3-architecture.md), [`WAVE-14-MANIFEST.md`](./waves/wave-14/WAVE-14-MANIFEST.md), [`track-d-app-integration-and-v1-3.md`](./waves/wave-14/track-d-app-integration-and-v1-3.md), [R17](../research/R17-wave-14-v1-3-scope.md), [A10](../analysis/A10-wave-14-p18-ci-budget-and-v1-3-metrology.md) (**Brief `H10`: `H10-T1`, `H10-T5`, `H10-T6`**), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), and [ADR 024](../decisions/024-platform-science-manual-and-calculation-audit.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md` *(empty)*, `docs/handoffs/sessions/2026-12-02-wave-14-14a-checkpoint.md`, `docs/decisions/026-wave-14-v1-3-architecture.md`, `docs/prompts/waves/wave-14/WAVE-14-MANIFEST.md`, and `docs/prompts/waves/wave-14/track-d-app-integration-and-v1-3.md`.
   - **Workspace Isolation:** Verify `/home/dac/projects/sjcad` branch state before editing; if archival branch `feat/product-realism-belts-buckles-watches` is still checked out there, create clean isolated worktrees under `/tmp/` branched off `origin/main` (e.g., `git worktree add -B feat/wave-14-track-d /tmp/sjcad-w14-track-d origin/main`, hydrating `node_modules` with local `@sjcad/*` symlinks). Never touch `/home/dac/projects/sjcad`.
   - **Immutable Locks:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM), `packages/app/handson/harness.ts` (`0.15` / `0.005`), `packages/app/pwa-sw-plugin.ts`, `wasm/**` (`occt-wasm@5.18.6-sjcad.1`), and `179e171`'s perf-only `{ trackRenderInfo?: boolean }` contract in `three-browser-vite-plugin.ts`.

2. **Execute Phase 14B Track D (`W14-APP-INTEGRATION`, `feat/wave-14-track-d`, off post-14A `main`, built-in `14B-a`/`14B-b` 70% Context Valve):**
   - Follow [`track-d-app-integration-and-v1-3.md`](./waves/wave-14/track-d-app-integration-and-v1-3.md) strictly:
     - Re-export `exploded-view.ts` from `packages/assembly/src/index.ts`; activate `src/exploded-view.ts` in `packages/assembly/{stryker.config.json,vitest.stryker.config.ts}` and `.github/workflows/mutation.yml` (`assembly-schema-se3`, `79 -> 80` Phase 2A / `94 -> 95` total modules; update `w11-group-q-tools.test.ts`; run local `assembly-schema-se3` Stryker check confirming `@sjcad/assembly >= 59%`, `0` `RuntimeError`s).
     - Append `EQ-ASSY-005` (`54 -> 55`, `platformVersion: "1.3.0"`) across `docs/manual/{README,01,04,08}.md`, `formula-registry.json`, and `manual-science-audit.test.ts` (`npm run manual:audit` & `manual:build` PASS).
     - Wire `EVALUATE_ASSEMBLY_EXPLODE` Worker RPC (`51 -> 52`, canonical `id: number` / `ok: true`), `AssemblyViewportRenderer` in-place `InstancedMesh` updates + `1` `THREE.LineSegments` trail cleanly disposed on `clear()`/`dispose()`, `AssemblyWorkbenchPanel` Exploded View section strictly below BOM (`0` header/ribbon shift), and `7` interactive `asm-explode-*` entries in `hover-help-v1.json` (`100%` static + live-DOM CI gate green).
     - Execute mandatory **`W14-S1` / `W14-S2`** (auto-refreshing `shop-catalogs-v1.json`) holding **`P-18 <= 495,000 B`** (`target <= 494,000 B`, strictly `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js <= 2,900 B < 5,000 B`).
     - Ship Playwright E2E (`packages/app/e2e/w14-exploded-views.spec.ts` proving live `AP242` STEP SHA-256 zero-leakage at `factor = 100%` vs `0%` and `0.000000` mass/BOM delta) and **Layer 2 Script `17`** (`packages/app/handson/scripts/17-w14-exploded-views.handson.ts`, `4/4 PROVED_FAIL`, `0` hooks, dedicated atomic golden commit keeping `01`–`16` goldens 100% untouched: `74/75` `0.0000%`, `09-01.png <= 0.0025 << 0.005`).
   - Obtain mandatory **Dual `@jay` (`CERTIFIED PASS`) + `@hamilton` Brief `H10` (`H10-T1`, `H10-T5` `METROLOGY & CONVERSION CERTIFIED PASS`)** sign-off and green Layer 3 CI -> merge `feat/wave-14-track-d` onto `main`.

3. **70% Context Checkpoint Valve -> Stage Close (`chore/wave-14-close` -> tag `v1.3.0`):**
   - If context reaches `60–65%` after merging Track D (or after `14B-a`), stop cleanly without compacting, write a checkpoint handoff PR, and advance `NEXT-CHAT.md` to Stage Close (`chore/wave-14-close`).
   - Otherwise execute `WAVE-14-MANIFEST.md` §3.1 Merge 5 (`verify`, `manual:audit`, `manual:build`, `Q-02`, **`26`-shard `Q-01`**, live 3-OS `E-02`, fresh cached corpora, Layer 2 `01`–`17`, `bench --check-regression` vs `v1.2.0` `016d724`, uniform `1.2.0 -> 1.3.0` bump, Dual `@jay` + `@hamilton` `H10-T6`, merge & cut annotated tag **`v1.3.0`**, advance `NEXT-CHAT.md`).
