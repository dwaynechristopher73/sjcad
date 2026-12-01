# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 12 Pre-Wave Hygiene `#108`–`#110` + Stage 0 `#111` + Phase 12A `#112`–`#114` + Phase 12B Track D `#116` `100%` COMPLETE GREEN on `main` (`ea8753d` + `chore/wave-12-track-d-checkpoint`)** — `931/931` Vitest [`166` files], `32/32` E2E, `69/69` Layer 2 `01`–`15` [`5/5 PROVED_FAIL`], `Q-02` `89.05%` headless / `93.89%` Tier-A app, **`P-18 = 494,768 B <= 495,000 B`** [`5,232 B` reserve, `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js = 2,595 B`], Dual `@jay` + `@hamilton` Brief `H8` Certified across Stage 0 & Tracks A–D) | **Base `main`:** clean `main` post-`chore/wave-12-track-d-checkpoint` merge (based on `ea8753d`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 12 Stage Close (`chore/wave-12-close` -> annotated tag `v1.1.0`)**

Act as the **Wave 12 Release Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 022](../decisions/022-wave-12-v1-1-architecture.md), [`docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md`](./waves/wave-12/WAVE-12-MANIFEST.md) §3.1, [A8](../analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md) (**Brief `H8-T1`, `H8-T8`**), [ADR 009](../decisions/009-live-browser-and-ci-verification.md), [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/2026-11-30-wave-12-track-d-checkpoint.md`, `docs/prompts/INBOX.md`, `docs/decisions/022-wave-12-v1-1-architecture.md`, and `docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md` §3.1.
   - **Workspace Isolation:** `/home/dac/projects/sjcad` still holds archival branch `feat/product-realism-belts-buckles-watches` (`43eafd7`). Execute Stage Close strictly in a clean isolated worktree branched off `main` (`git checkout -B chore/wave-12-close main`).
   - **`+0 B` Runtime JS Discipline:** App JS stands at **`494,768 B <= 495,000 B`** (`232 B` below Track D/v1.1.0 cap; `5,232 B` below immutable `500,000 B`). Keep Stage Close strictly **`+0 B` runtime JS** (zero runtime `src/` additions).

2. **Full Integrated Desktop & Cross-OS Certification (`chore/wave-12-close`):**
   - Run uncontended desktop **`npm run verify`** (`0` skipped, `0` ESLint warnings, `7/7` typecheck, all Vitest & `32/32` Playwright E2E), **`npm run test:coverage`** (`Q-02` above locked floors), and **`node scripts/check-bundle-size.mjs`** (`<= 495,000 B`, strictly `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js < 5,000 B`).
   - Run **`16`-shard `Q-01` StrykerJS** across all `6` headless packages (`0` runtime errors, every package above locked `thresholds.break`, `@sjcad/leather >= 36%` lifted by `>= 50%` `OR-17` kill rates) and commit `docs/benchmarks/mutation/<date>-<shortSha>-summary.json`.
   - Trigger & verify live 3-OS **`.github/workflows/cross-os-determinism.yml`** on `main` (`E-02` `100%` byte parity across `ubuntu-latest` / `macos-latest` / `windows-latest`) and commit `docs/benchmarks/cross-os/e02-summary-<shortSha>.json`.
   - Run desktop cached **`F-02` & `X-05` corpus replay** (`0` CAD files in Git, `0` PR CI network calls, `P-13 = 0` leaks, `peakRSS <= 2.5 GB`) and commit refreshed `docs/benchmarks/corpora/*.json` (honestly recording exact measured percentages without weakening `>= 99%` or `volRel <= 1e-5` per `ADR 021` §7).
   - Run desktop Layer 2 **`DISPLAY=:1 npm run test:handson`** (`01`–`15`, `15/15` scripts / `69/69` steps PASS, `0` hooks, `maxDiff <= 0.005`, `PROVED_FAIL` verified) and commit refreshed `docs/handson/reports/latest-handson-summary.json`.
   - Run desktop **`npm run bench -- --check-regression`** vs `v1.0.0` (`552efaf`, `0` regressions) and refresh `docs/benchmarks/SCORECARD.md`.

3. **Uniform `v1.1.0` Release Packaging, Dual Sign-Off (`H8-T8`), Merge & Tag:**
   - Perform uniform **`1.0.0 -> 1.1.0`** version bump across root + `7` workspaces (`package.json`, `package-lock.json` via `npm install --package-lock-only`, `0` dependency changes) and polish `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-close.md`, and `docs/prompts/INBOX.md`.
   - Advance `docs/prompts/NEXT-CHAT.md` cleanly to **Wave 13 Planning (`docs/plan-wave-13` — `OR-14` Hover-Help, `OR-15` Virtual Machine Accuracy Verifier, `OR-16` Material Shrink/Expansion Advisor & `INBOX` `sparse-linear-algebra` CI coverage hygiene)**.
   - Obtain final mandatory **Dual `@jay` (`CERTIFIED PASS`) + `@hamilton` Brief `H8` (`H8-T1`, `H8-T8` `METROLOGY & CONVERSION CERTIFIED PASS`)** Sign-Off, open PR & confirm Layer 3 GitHub Actions CI green, merge `chore/wave-12-close` to `main`, and cut + push annotated tag **`v1.1.0`**.
