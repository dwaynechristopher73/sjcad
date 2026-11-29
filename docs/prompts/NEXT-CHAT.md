# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 11 Phases 11A & 11B `100%` MERGED GREEN on `main` `73a5438`** — PRs `#103`/`#102`/`#101`/`#104` green CI + Dual `@jay`/`@hamilton` Brief `H7` PASS, `807/807` Vitest across `148` files, `30/30` E2E, `0` ESLint warnings [`eslint.baseline.mjs` deleted, `14.6 s`], V8 coverage floors PASS [`87.61%` headless / `93.83%` Tier-A app], `P-18 = 490,849 B <= 492,000 B` [`9,151 B` reserve, `3` `.js` assets] / `4,620,162 B` WASM / `dist/sw.js = 2,353 B`, live 3-OS `E-02` CI `46240728505` **`SUCCESS`** on `73a5438`, uniform `1.0.0` GA packaging) | **Base `main`:** clean post-checkpoint `main` (off `73a5438`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 11 Stage Close (`chore/wave-11-close` — `98 -> 106/112` `100%` Non-Gap Scorecard Closure & `v1.0.0` GA Release Tag)**

Act as the **Wave 11 Release Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 021](../decisions/021-wave-11-scorecard-closure-and-v1-ga.md), [WAVE-11-MANIFEST.md](./waves/wave-11/WAVE-11-MANIFEST.md), [docs/RELEASE-CHECKLIST.md](../RELEASE-CHECKLIST.md), [docs/analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md](../analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md) §6.2 (**Brief `H7`**), and [2026-11-29-wave-11-exec-checkpoint.md](../handoffs/sessions/2026-11-29-wave-11-exec-checkpoint.md):

1. **Mandatory Startup Reads & Isolation Check:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/handoffs/sessions/2026-11-29-wave-11-exec-checkpoint.md`, `docs/RELEASE-CHECKLIST.md`, and `docs/analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md` §6.2 (**Brief `H7`**).
   - **Workspace Isolation Check:** Run `git status -sb` first; if an unrelated side-track branch (`feat/product-realism-belts-buckles-watches`) is still checked out in `/home/dac/projects/sjcad`, run `chore/wave-11-close` inside a clean isolated Git worktree off `origin/main` (sharing gitignored `--cache-dir=/home/dac/projects/sjcad/.corpus-cache`) so zero work is disturbed.
   - **Locked Owner Decision (`2026-11-29`):** Keep the current private / all-rights-reserved notice (`no LICENSE file yet`) for `v1.0.0` GA.
   - **Immutable Locks:** Hold **`P-18 <= 492,000 B`** (`490,849 B`, `>= 8,000 B` reserve below immutable `500,000 B`, `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js = 2,353 B`), `scripts/check-bundle-size.mjs` & `harness.ts` (`0.15`/`0.005`) untouched, **`0` corpus CAD files in Git**, and **`0` network calls in PR CI / `npm run verify`**.

2. **Harvest Live `E-02` (`25/25` Lead Score) & Close `Q-01` StrykerJS (`runtimeError === 0`):**
   - **`E-02` (Already Green on `73a5438`!):** Download verified 3-OS artifact from [GitHub Actions run `46240728505`](https://github.com/dwaynechristopher73/sjcad/actions/runs/46240728505) (`gh run download 46240728505`) and commit `docs/benchmarks/cross-os/e02-summary-73a5438.json` (re-trigger `cross-os-determinism.yml` only if any `packages/*/src/**` file changes).
   - **`Q-01` (Triage Run [`46240761491`](https://github.com/dwaynechristopher73/sjcad/actions/runs/46240761491)):** Inspect failed shard logs (`interchange-2d` `59s`, `kernel-solver-topo` `1m01s`, `cam-pure` `2m36s`, `leather-patterns` `73m`, plus `90m` timeouts on `leather-unroll-nest` & `kernel-document`; `horology-pure`/`interchange-3d`/`assembly-pure` already passed!). Fix root cause in Stryker/Vitest configs (and sub-shard `> 90m` shards in `.github/workflows/mutation.yml` if needed), run all packages cleanly (`runtimeError === 0`, fast on 32-thread desktop or CI), lock real Phase 2A `thresholds.break` floors (`Math.floor(firstRealScore)`), and commit `docs/benchmarks/mutation/<date>-<sha>-summary.json`.

3. **Run Out-of-Git Desktop Corpora (`X-03`, `X-05`, `F-02`, Optional `MG-5`) & Desktop Layer 2 (`Q-05`):**
   - **Corpora:** Ensure `7z`/`bsdtar` is available on host (note: `/usr/bin/unzip` is installed and `814 GB` disk is free; install `p7zip-full` or `libarchive-tools` if `7z`/`bsdtar` is absent for `abc_0000_step_v00.7z`), run `npm run bench:fetch-corpora -- --corpus=all --accept-licenses --print-pins`, pin real 64-hex SHA-256 digests in `packages/kernel/src/bench/corpus-manifest.ts` (`0` CAD files in Git!), run `replay-corpora.mjs --write-summary` (`X-03`, `X-05`, `F-02`, optional `MG-5`), and commit zero-CAD-asset `docs/benchmarks/corpora/<id>-summary.json`.
   - **Desktop Layer 2 (`Q-05`):** Run uncontended desktop `npm run test:handson` (`01`–`14`, `64/64 PASS`, `0` hooks, fresh `PROVED_FAIL` proof, outside sandbox with desktop display) and commit `docs/handson/reports/latest-handson-summary.json` + report.

4. **Generate `106/112` Scorecard, Secure Final Dual Sign-Off, Merge `chore/wave-11-close` & Tag `v1.0.0`:**
   - Run uncontended desktop `npm run verify`, `npm run test:coverage`, `node scripts/check-bundle-size.mjs`, and `npm run bench -- --check-regression` -> verify **`106/112` Scorecard = `105/105` non-gap (`80/80` Parity + `25/25` Lead) + `1` report-only `A-04`** (`0` FAIL, `0` regressions `> +25%`, strictly `6` unmeasured `DECLARED-GAP` rows).
   - Refresh `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/*`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-close.md`, `docs/prompts/INBOX.md`, and `docs/prompts/NEXT-CHAT.md`.
   - Spawn **`jay-verifier`** (`CERTIFIED PASS`) AND **`hamilton-analyst`** (Brief `H7` Final Veto Checklist `A7` §6.2 `METROLOGY & CONVERSION CERTIFIED PASS`) for mandatory final Dual Sign-Off.
   - Open & merge PR `chore/wave-11-close` (green Layer 3 CI), then create and push annotated release tag **`v1.0.0`**!
