# Wave 26 Phase 26A — Track A (`W26-Q01-Q04-RATCHET-AND-LINT-SPLIT`, `feat/wave-26-track-a`) — `Q-01` Upward Floor Ratchets (`@sjcad/horology 41% -> 58%`, `@sjcad/cam 46% -> 47%`, Locking `60/50/42/58/61/47`), Proactive `Q-04` `9 -> 10` `app-src` Split (`<= 9` Desktop Cap) & `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 26A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 038](../../../decisions/038-wave-26-v1-15-architecture.md) §2 · [R29](../../../research/R29-wave-26-v1-15-scope.md) §2.3, §4.3 · [A22](../../../analysis/A22-wave-26-p18-headroom-and-v1-15-metrology.md) §2–§3 & Brief `H22-T2` · [WAVE-26-MANIFEST.md](./WAVE-26-MANIFEST.md).
- **Empirical Grounding (CI Run [`48816608645`](https://github.com/dwaynechristopher73/sjcad/actions/runs/48816608645) & `v1.14.0` `Q-04`):**
  - `@sjcad/horology` surged `+18.34 pp` to **`61.1522%`** (`killed = 1,567`, `TO = 4` [`0.1557%`], `scored = 2,569`, `killed`-only **`60.9965%`**). Ratcheting **`41% -> 58%` (`+17 pp`)** yields `+3.15 pp` (`+80.98` muts), **`M/TO = 20.25×`**, and `+3.00 pp` (`+76.98` kills) `killed`-only immunity with `+0` Wave 26 horology shards.
  - `@sjcad/cam` held exact **`48.8906%`** across `2` consecutive zero-drift live CI runs (`killed = 8,318`, `TO = 165`, `scored = 17,351`, `killed`-only **`47.9396%`**). Ratcheting **`46% -> 47%` (`+1 pp`)** yields `+1.89 pp` (`+328.03` muts), **`M/TO = 1.99×`**, and `+0.94 pp` (`+163.03` kills) `killed`-only immunity.
  - `@sjcad/leather` (`43.89%`) **HOLDS at `42%`** ahead of Track C expanding `19 -> 21` shards; `cam-probing-pickup` (`30.20 min`) is monitored with a hard `> 33.0 min` Wave 27 split trigger (`0` splits in Wave 26).
  - `Q-04` ESLint `bench` crossed `10.80 s` for the first time at **`10.99 s`** (`589` files / `9` groups; `#1` critical path `app-src` `56` files = exact `28` `ui` + `28` `core`). Splitting `app-src` into `app-src-ui` + `app-src-core` with desktop concurrency cap `<= 9` restores `~1.5–2.2 s` headroom while preserving identical desktop peak RSS (`<= 9` workers / `< 7.0 GB` PSS) and 2-vCPU CI `maxConcurrency === 4` (`< 5.5 GB` PSS).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w26-track-a` on `feat/wave-26-track-a` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 5 files ONLY):**
  1. `packages/horology/stryker.config.json` *(`L29`: `"break": 41` -> `"break": 58` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `packages/cam/stryker.config.json` *(`L44`: `"break": 46` -> `"break": 47` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  3. `scripts/run-lint.mjs` *(`L52-61`: split `app-src` [`56` files] into `app-src-ui` [`28` files] + `app-src-core` [`28` files]; `L135`: cap desktop concurrency at `<= 9` via `Math.min(LINT_GROUPS.length, Math.max(4, Math.min(9, availableParallelism())))`)*
  4. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L337` `9 -> 10`, `L343` title + static assertion for `Math.min(9, availableParallelism())` desktop cap `<= 9` / CI `=== 4`; `L522` `horology: 41 -> 58`; `L524` `cam: 46 -> 47`; `L1420-1446` CAM negative CLI control `46/54` vs `47.00%`; `L1475-1500` Horology negative CLI control `57/43` vs `58.00%`; hold `kernel 60`, `interchange 50`, `leather 42`, `assembly 61`, and `105` shards / `102` Ph. 2A / `119` files unchanged!)*
  5. `docs/handoffs/sessions/<YYYY-MM-DD>-wave-26-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/leather/**`, `packages/{kernel,interchange,assembly}/stryker.config.json`, `packages/kernel/src/**`, `packages/horology/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/cam/{src/**,tests/**,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 26 `Q-01` 6-package floor vector **`60 / 50 / 42 / 58 / 61 / 47`** with CLI negative-control proofs for both `@sjcad/horology` and `@sjcad/cam`, deliver the proactive `Q-04` `9 -> 10` `app-src` ESLint split with desktop concurrency cap `<= 9` (lowering warm `Q-04` comfortably `< 10.80 s` with `0` warnings and `0` omitted/duplicated files), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchets (`@sjcad/horology 41% -> 58%` & `@sjcad/cam 46% -> 47%`):**
   - Update `packages/horology/stryker.config.json:29` (`"break": 41` -> `"break": 58`) and `packages/cam/stryker.config.json:44` (`"break": 46` -> `"break": 47`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L522` (`horology: 58`) and `L524` (`cam: 47`), verifying exact vector `kernel: 60`, `interchange: 50`, `leather: 42`, `horology: 58`, `assembly: 61`, `cam: 47`.
     - Update the `@sjcad/cam` negative CLI control (`L1420-1446`) to feed `46` Killed / `54` Survived (`46.00% < 47.00%`) in `src/turning/turning-2axis.ts` asserting `lowCamCli.status === 1` and `stderr` containing `'thresholds.break 47.00%'`.
     - Update the `@sjcad/horology` negative CLI control (`L1475-1500`) to feed `57` Killed / `43` Survived (`57.00% < 58.00%`) in `src/involute-gear.ts` asserting `lowHorologyCli.status === 1` and `stderr` containing `'thresholds.break 58.00%'`.
     - Leave `105`-shard / `102`-Ph.2A / `119`-module assertions untouched (owned by Track C).
2. **Proactive `Q-04` `9 -> 10` `app-src` Split & Memory Guard (`scripts/run-lint.mjs`):**
   - Replace `app-src` (`L52-61`) with two exact 28-file sibling groups:
     - `id: 'app-src-ui'`, `args: Object.freeze(['packages/app/src/ui', '--max-warnings=0'])`
     - `id: 'app-src-core'`, `args: Object.freeze(['packages/app/src/main.ts', 'packages/app/src/perf-telemetry.ts', 'packages/app/src/persistence', 'packages/app/src/pwa', 'packages/app/src/sketch', 'packages/app/src/viewport', 'packages/app/src/worker', 'packages/app/pwa-sw-plugin.ts', 'packages/app/occt-wasm-vite-plugin.ts', 'packages/app/three-browser-vite-plugin.ts', '--max-warnings=0'])`
   - Update `scripts/run-lint.mjs:135` to:
     ```js
     const maxConcurrency = Math.min(LINT_GROUPS.length, Math.max(4, Math.min(9, availableParallelism())));
     ```
     (keeps desktop concurrent ESLint workers `<= 9` / PSS `< 7.0 GB` and 2-vCPU CI strictly `maxConcurrency === 4` / PSS `< 5.5 GB`).
   - Update `w11-group-q-tools.test.ts:337` (`toHaveLength(10)`), `L343` title (`10 LINT_GROUPS`), and add a static assertion proving `scripts/run-lint.mjs` enforces `Math.min(9, availableParallelism())`.
   - Measure cold & warm wall time + peak RSS via `/usr/bin/time -v npm run lint` proving warm `< 10.80 s` (`0` warnings, `0` omitted/duplicated files across all `589` files).
3. **Read-Only `Q-02` & Cached Desktop Corpora Zero-Regression Guard:**
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 87%` headless / `>= 93%` Tier-A).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/leather` (`42%` floor held; Track B & Track C own leather production code and `105 -> 107` shard wiring).
- Do not split `cam-probing-pickup` in Wave 26 (`18` split files remain unchanged).
- Do not modify application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-26-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # run cold + warm, log wall time & Max RSS
npm run test:coverage
# Read-only cached desktop corpora replay (X-03, F-02, X-05) without committing .corpus-cache/
node packages/kernel/scripts/replay-corpora.mjs
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,500 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ files tracked & only 5 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H22-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet Pass:** `packages/horology/stryker.config.json:29` is `"break": 58`, `packages/cam/stryker.config.json:44` is `"break": 47`, and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 42 / 58 / 61 / 47` and proving BOTH `@sjcad/horology 57% < 58.00%` AND `@sjcad/cam 46% < 47.00%` exit non-zero (`status === 1`), while `105` shards / `102` Ph. 2A / `119` files remain untouched.
2. **`Q-04` Split & Zero-Regression Pass:** `scripts/run-lint.mjs` exposes `10` disjoint `LINT_GROUPS` (`app-src-ui` `28` + `app-src-core` `28`, `0` omitted, `0` duplicated) with desktop cap `<= 9` / CI cap `=== 4`, warm `Q-04 < 10.80 s` (`0` warnings), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0`, and `P-18` is strictly `+0 B` vs Stage 0A (`4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `5` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H22-T2` CERTIFIED PASS are recorded.
