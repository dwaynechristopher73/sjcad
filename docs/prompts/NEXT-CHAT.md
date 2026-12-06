# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 17 Phase 17A `#154`/`#156`/`#155` `1447239` + Phase 17B Sole Integrator `#158` `543f521` `100%` COMPLETE GREEN** — `P-18 = 489,326 B <= 490,000 B` Target [`10,674 B` reserve across `3` `.js` assets, `4,625,179 B` WASM `+0 B`, `dist/sw.js = 2,717 B`], **`85` canonical `Q-01` shards / `100` pure modules** [`kernel-document-h1a`/`h1b` + `interchange-2d-drawing-pdf`, `document-session.ts` `13` shards `4,639/4,639` `delta = 0`, local Stryker `69.69% >= 65%`, `0` `RuntimeError`s], `D-02` promoted **`81/25/6`**, `OR-18` `60` `EQ-*` `"1.6.0"`, `1,101/1,101` Vitest, `45/45` E2E, `91/91` Layer 2 `01`–`20` [`19/19` historical goldens untouched], `INBOX.md` empty) | **Base `main`:** clean `main` post-`chore/wave-17-17b-checkpoint` merge (atop `543f521`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 17 Stage Close (`chore/wave-17-close` -> annotated tag `v1.6.0`)**

Act as the **Wave 17 Stage Close Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 029](../decisions/029-wave-17-v1-6-architecture.md), [`WAVE-17-MANIFEST.md` §3](./waves/wave-17/WAVE-17-MANIFEST.md), [R20](../research/R20-wave-17-v1-6-scope.md), [A13](../analysis/A13-wave-17-p18-headroom-and-v1-6-metrology.md) (**Brief `H13`: `H13-T1`, `H13-T6`**), [ADR 011](../decisions/011-competitive-benchmark-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), and [ADR 024](../decisions/024-platform-science-manual-and-calculation-audit.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/handoffs/sessions/2026-12-05-wave-17-17b-checkpoint.md`, `docs/handoffs/sessions/2026-12-05-wave-17-track-d.md`, `docs/decisions/029-wave-17-v1-6-architecture.md`, and `docs/prompts/waves/wave-17/WAVE-17-MANIFEST.md` §3.
   - **Workspace Isolation:** Leave `/home/dac/projects/sjcad` untouched if archival `feat/product-realism-belts-buckles-watches` is still checked out there; create a clean isolated worktree **`/tmp/sjcad-w17-close`** on branch **`chore/wave-17-close`** off post-checkpoint `origin/main` (hydrate `node_modules` with local `@sjcad/*` symlinks, and mount `/home/dac/projects/sjcad/.corpus-cache/{abc-step-1000,fusion360-gallery,nist-mbe-pmi,voron-2.4}` as symlinks inside a real `/tmp/sjcad-w17-close/.corpus-cache/` directory so it remains 100% gitignored).
   - **Node/npm Path:** `node` (`v26.13.1`) and `npm` live in `/home/dac/.local/bin` (`export PATH="/home/dac/.local/bin:$PATH"`).
   - **Immutable Locks:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM), `packages/app/handson/harness.ts` (`0.15` / `0.005`), `packages/app/pwa-sw-plugin.ts`, commit `179e171`'s perf-only `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts`, **`wasm/**` (`occt-wasm@5.18.6-sjcad.2`, `4,625,179 B`, `+0 B` WASM)**, and all `20/20` golden directories (`01`–`20`).

2. **Execute Wave 17 Stage Close Gates & Release Ceremony (`chore/wave-17-close`, `WAVE-17-MANIFEST.md` §3):**
   - **Uniform Version Bump (`1.5.0 -> 1.6.0`):** Bump `"version"` uniformly across root `package.json`, all `7` workspace `packages/*/package.json`, and `package-lock.json` (`0` dependency changes). Verify `npm run build && npm run check:bundle` preserves **`P-18 <= 490,000 B` Target** (`489,326 B` baseline, `+0 B` WASM, `dist/sw.js = 2,717 B`).
   - **Trigger Live CI Workflows on the Release Code Commit (`chore/wave-17-close`):**
     1. **Live 2-vCPU CI `85`-Shard `Q-01` Mutation Run (`.github/workflows/mutation.yml`, `H13-T6`):** Must complete **`85 / 85` shards PASS `<= 45.00 min`** with **`0` timeouts, `0` desktop fallback shards, `0` `RuntimeError`s**, strict Layer A (`85/85`) + Layer B (`100/100` files) completeness guard PASS, and all `6/6` package floors PASS; commit `docs/benchmarks/mutation/2026-12-05-<sha>-summary.json`.
     2. **Live 3-OS `E-02` Cross-OS Determinism Run (`.github/workflows/cross-os-determinism.yml`):** `ubuntu-latest` / `macos-latest` / `windows-latest` `100%` byte-identical `AP214`/`AP242`/`SVG`/`DXF` + `matchesNodeKernel: true`; commit `docs/benchmarks/cross-os/e02-summary-<sha>.json`.
   - **Execute Uncontended Desktop Suites:**
     1. `npm run verify` (`7/7` TS, `Q-04 < 11.8 s` `0` warnings, `1,101/1,101` Vitest, `P-18 <= 490,000 B` Target / `+0 B` WASM, `45/45` E2E), `npm run manual:audit` (`16/16`, `60` `EQ-*`, `"1.6.0"`), `npm run manual:build`, and `npm run test:coverage` (`Q-02`).
     2. **Fresh Desktop Cached Corpora Replay:** `X-03 = 5/5 (<= 1e-6)`, `F-02 >= 97.50%` (`>= 1,683/1,725`, `0` crashes, `1e-5` locked), `X-05 >= 97.40%` (`>= 976/1,000`, `0` WASM crashes, `0` leaks), `0` `.corpus-cache/` files in Git.
     3. **Full Desktop Layer 2 Hands-On (`01`–`20`):** `91 / 91 PASS`, `0` hooks, `maxDiff <= 0.5%`, commit `docs/handson/reports/latest-handson-summary.json` & `docs/handson/reports/2026-12-05-wave-17-close-<sha>.md`.
     4. **Uncontended Desktop Benchmarks (`npm run bench -- --check-regression --use-cached-corpora-summary` vs `v1.5.0` `71badc2`):** Finalize **`107 / 112` Scorecard (`81 MUST_MATCH | 25 BEAT | 6 DECLARED_GAP`)**, `P-07 <= 500 ms` hard (`<= 475 ms` watch), `0` regressions; commit updated `docs/benchmarks/SCORECARD.md` & `docs/benchmarks/results/`.
   - **Docs, ADR 011 Amendment & Release Cut:**
     - Amend `docs/decisions/011-competitive-benchmark-architecture.md` (§1, §2, §8, §9) recording `D-02` promotion (`81/25/6`, `G-08` closed) and Wave 17 `Q-01`/`F-02`/`X-05` milestones.
     - Update `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/2026-12-05-wave-17-close.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 18 Planning** (via `@franklin`, `@hamilton`, `@adams`).
     - Secure mandatory independent Dual **`@jay` (`CERTIFIED PASS`) + `@hamilton` Brief `H13` (`H13-T1`, `H13-T6`: `METROLOGY & CONVERSION CERTIFIED PASS`)** Sign-Off, confirm PR Layer 3 CI `100%` green, merge `chore/wave-17-close` into `main`, and cut & push annotated tag **`v1.6.0`**.
