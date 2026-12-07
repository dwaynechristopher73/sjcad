# SJ Cad — Single Canonical Next-Chat Pointer (`docs/prompts/NEXT-CHAT.md`)

> **Rule (`.agents/rules/04-next-chat-prompt.md`):** This file on `main` is the **sole authoritative launch prompt** for the next primary session. Start every new primary chat with:
> `Run docs/prompts/NEXT-CHAT.md on SJ Cad.`

---

## Active Queue Target — **Execute Wave 19 Stage Close (`chore/wave-19-close` -> Annotated Tag `v1.8.0`)**

- **Base Branch / Verified Integrated State:** Clean `origin/main` post-`chore/wave-19-19b-checkpoint` merge atop **Wave 19 Phase 19A + 19B `100%` merged (`24a76b6`: PRs `#170`, `#172`, `#171`, `#173`, all 4 Dual `@jay` + `@hamilton` Brief `H15` Certified & Layer 3 CI Green):**
  - **`P-18`:** **`488,133 B / 500,000 B`** (`3` `.js` assets; beats **`488,500 B` Stretch** & **`490,000 B` Target**; **`4,625,179 B` WASM `+0 B`** `occt-wasm@5.18.6-sjcad.2`; `dist/sw.js = 2,717 B < 5,000 B`).
  - **Suites:** `1,155/1,155` Vitest (`195` files), `49/49` Playwright E2E, `18/18` `manual:audit` (`64` `EQ-*`, `"1.8.0"`, `362,101 B` zero-CDN `manual.html`), `99/99` Layer 2 (`01`–`22`, `4/4 PROVED_FAIL` on Script `22`, `21/21` historical dirs `01`–`21` untouched), `Q-04 = 10.89–11.12 s < 11.8 s`, `Q-02 = 90.18%` headless / `94.06%` Tier-A.
  - **Pre-Dispatched Live CI Runs on `24a76b6` (Inspect & Ingest First!):**
    - **Live 2-vCPU `93`-Shard `Q-01` (`mutation.yml`):** Run **[`47872655051`](https://github.com/dwaynechristopher73/sjcad/actions/runs/47872655051)** (`ref: main @ 24a76b6`)
    - **Live 3-OS `E-02` (`cross-os-determinism.yml`):** Run **[`47872662679`](https://github.com/dwaynechristopher73/sjcad/actions/runs/47872662679)** (`ref: main @ 24a76b6`)
- **CRITICAL WORKSPACE ISOLATION RULE:** `/home/dac/projects/sjcad` still holds archival branch `feat/product-realism-belts-buckles-watches`. **NEVER read or modify `/home/dac/projects/sjcad`.** Execute Stage Close inside a clean isolated worktree `/tmp/sjcad-w19-close` (`chore/wave-19-close`) branched off `origin/main` (with pre-linked `node_modules` and `.corpus-cache -> /home/dac/projects/sjcad/.corpus-cache`).

## Mission & Stage Close Runbook (`WAVE-19-MANIFEST.md` §3.1 Merge 5, `ADR 031`, Brief `H15`)

Act as the **Wave 19 Release Coordinator** following [`AGENTS.md`](../../AGENTS.md), [`docs/decisions/031-wave-19-v1-8-architecture.md`](../decisions/031-wave-19-v1-8-architecture.md), [`docs/prompts/waves/wave-19/WAVE-19-MANIFEST.md`](./waves/wave-19/WAVE-19-MANIFEST.md) §3.1 Merge 5, [`docs/analysis/A15-wave-19-p18-and-v1-8-metrology.md`](../analysis/A15-wave-19-p18-and-v1-8-metrology.md) (Brief **`H15-T1`**, **`H15-T6`**), and [`docs/handoffs/sessions/2026-12-07-wave-19-19b-checkpoint.md`](../handoffs/sessions/2026-12-07-wave-19-19b-checkpoint.md):

1. **Mandatory Startup Reads & Isolated Worktree Setup:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md` *(note: keep Hamilton's Wave 20 UX note in Pending Injected Notes for Wave 20 `@planner` triage!)*, `docs/handoffs/sessions/2026-12-07-wave-19-19b-checkpoint.md`, and `docs/prompts/waves/wave-19/WAVE-19-MANIFEST.md` §3.1 Merge 5.
   - Create `/tmp/sjcad-w19-close` (`chore/wave-19-close`) off `origin/main`, link `node_modules` and `.corpus-cache`.
2. **Ingest Pre-Dispatched Live CI Artifacts (`24a76b6`):**
   - Inspect & download **live 2-vCPU `93`-shard `Q-01`** run `47872655051` (verify **`93/93` shards PASS `<= 38.0 min` target / `<= 42.5 min` hard, `0` timeouts, `0` desktop fallbacks, `0` `RuntimeError`s, strict Layer A + Layer B completeness guard PASS, ALL `6/6` ratcheted floors `60/46/40/33/61/35` PASS!**) and commit `docs/benchmarks/mutation/<date>-24a76b6-summary.json`.
   - Inspect & download **live 3-OS `E-02`** run `47872662679` (verify `linux`/`darwin`/`win32` `100%` byte-identical + `matchesNodeKernel: true`) and commit `docs/benchmarks/cross-os/e02-summary-24a76b6.json`.
3. **Uncontended Desktop Verification, Corpora, Layer 2 & Scorecard (`v1.8.0`):**
   - Run uncontended desktop `npm run verify` (`Q-04 < 12.0 s`, `P-18 <= 490,000 B` Target / `<= 488,500 B` Stretch / `<= 495,000 B` Hard Cap across `3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,900 B < 5,000 B`, `1,155/1,155` Vitest, `49/49` E2E), `npm run manual:audit` (`18/18`, `64` `EQ-*`, `"1.8.0"`), `npm run manual:build`, and `npm run test:coverage` (`Q-02` above locked floors).
   - Run fresh desktop cached corpora replay (`X-03 5/5 <= 1e-6`, `F-02 >= 97.91%` [verified `98.09%`] `0` regressions `0` crashes `1e-5` locked, `X-05 >= 97.80%` [verified `98.10%`] `0` WASM crashes `0` leaks `00000754` guard intact; `git ls-files .corpus-cache/ === 0`).
   - Run desktop Layer 2 `npm run test:handson` (`01`–`22` `99/99` PASS, `0` hooks, `maxDiff <= 0.005`, `01`–`21` untouched).
   - Run uncontended desktop `npm run bench -- --check-regression --use-cached-corpora-summary` vs `v1.7.0` (`c6870ce`: `25/25` PASS, `P-01 <= 1.0 s`, `P-02 <= 800 ms`, **`P-07 <= 475.0 ms` watch / `<= 500.0 ms` hard**, `S-05` 21-sample steady-state p95 `<= 4/16 ms`, `S-06 <= 50 ms`, `P-10 >= 30 FPS`, `P-12 <= 2.5 GB`, `P-13 = 0`, `P-17 = 0`, **`108/112` Scorecard `82/25/5`**).
4. **Uniform Version Bump (`1.7.0 -> 1.8.0`), Release Docs, Dual Sign-Off & Tag `v1.8.0`:**
   - Uniformly bump `1.7.0 -> 1.8.0` across root + `7` workspace `package.json` files and `package-lock.json` (`npm install --package-lock-only`, `0` dep changes).
   - Update `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/benchmarks/SCORECARD.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-close.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Plan Wave 20 (`v1.9.0`: `INFRA-WASM-3` `X-04` Semantic PMI + `BRepBndLib::AddOptimal` + `INBOX.md` D-02 UX cleanup)**.
   - Obtain final **Dual `@jay` (`CERTIFIED PASS`) + `@hamilton` Brief `H15` (`H15-T1`, `H15-T6` `METROLOGY & CONVERSION CERTIFIED PASS`)** Sign-Off, merge `chore/wave-19-close` via green Layer 3 CI PR, and cut + push annotated tag **`v1.8.0`**.
