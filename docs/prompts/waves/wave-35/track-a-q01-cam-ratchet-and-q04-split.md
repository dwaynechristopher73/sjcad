# Wave 35 Phase 35A — Track A (`W35-Q01-CAM-RATCHET-AND-Q04-SPLIT`, `feat/wave-35-track-a`) — `Q-01` Upward Floor Ratchet (`@sjcad/cam 49% -> 51%` `+2 pp` at `3.67×` M/TO, Locking `60/50/48/70/67/51`), Confirmed `0` Urgent Shard Splits, Proactive `Q-04` `11 -> 12` `app-src-worker` Split (`L150` `Math.min(12, ...)` Unchanged) + `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 35A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 047](../../../decisions/047-wave-35-v1-24-architecture.md) §2 · [R38](../../../research/R38-wave-35-assembly-bearing-l10h-preload-thermal.md) §1.1, §3.1 · [A31](../../../analysis/A31-wave-35-p18-headroom-and-v1-24-metrology.md) §3–§4 & Brief `H31-T2` · [WAVE-35-MANIFEST.md](./WAVE-35-MANIFEST.md).
- **Empirical Grounding (CI Run [`50387312562`](https://github.com/dwaynechristopher73/sjcad/actions/runs/50387312562) @ `9476140` & Live `v1.23.0` `Q-04` Profiling):**
  - `@sjcad/cam` surged **`+2.60 pp`** in Wave 34 to **`54.4809%`** (`28` shards, `K = 10,788`, `TO = 191` [`0.9478%`], `scored = 20,152`, **`killed`-only `53.5331%`**). Ratcheting **`49% -> 51%` (`+2 pp`)** clears every strict Hamilton safety criterion: **`M/TO = 3.67× >= 2.00×`**, **`+3.4809 pp` (`+701.48` muts) total margin**, **`+2.5331 pp` (`+510.48` pure kills -> 100%-timeout-wipeout immunity)**, **`1,375` extra undetected runway**, and strict Monotonic Net-Headroom Law (`+2 pp <= +2.60 pp` gain; `52%` is conservatively declined on a single CI run; `53%` is mathematically vetoed at `1.56×`).
  - All other `5` packages **HOLD** (`kernel 60`, `interchange 50`, `leather 48`, `horology 70`, and **`assembly 67` DOUBLE-LOCKED HOLD**: `68%` fails `M/TO >= 2.00×` at `1.88×` AND Wave 35 Track B/C expands `@sjcad/assembly 8 -> 10` shards).
  - **Confirmed `0` Urgent Shard Splits:** In live `125/125` `shardStats`, global fleet max is **`cam-verify = 1,593 s (26.55 min)`** — **`6.45 min` below the `33.0 min` watch** (`0` shards `>= 33 m`) -> **`0` edits to `.github/workflows/mutation.yml` or `scripts/run-mutation-summary.mjs`** (`125` shards, `120` Ph. 2A modules, `137` pure modules, `20` split files preserved until Track C)!
  - **Binding Proactive `Q-04` `11 -> 12` `app-src-worker` Split (`A31` §4.1–§4.2):** Live `v1.23.0` (`2892d0e`) `Q-04` drifted to **`10.79 s` cold / `10.42 s` warm / `bench: 10.97 s`** (`> 10.60 s` watch) across `664` files / `11` groups because `#1` critical-path group `app-src-core` (`28` files / `32,688 L`) is the ONLY remaining production multi-`tsconfig` group, serializing BOTH `packages/app/tsconfig.json` (`27` files) AND `packages/app/tsconfig.worker.json` (`cad.worker.ts`, `9,833 L`). Splitting `app-src-core` into **`app-src-core` (`27` files)** + **`app-src-worker` (`cad.worker.ts`)** consumes the exact **12th** desktop slot ALREADY built into `scripts/run-lint.mjs:150` (`Math.min(12, availableParallelism())` — ZERO edit to `L150` or `w11:360`!), pulling wall time cleanly back `< 10.50 s`!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w35-track-a` on `feat/wave-35-track-a` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 4 files ONLY):**
  1. `packages/cam/stryker.config.json` *(`L48`: `"break": 49` -> `"break": 51` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `scripts/run-lint.mjs` *(`L13-20, L61-76, L141`: proactively split `app-src-core` into `app-src-core` [`27` files, `tsconfig.json`] + `app-src-worker` [`packages/app/src/worker/cad.worker.ts`, `tsconfig.worker.json`], `11 -> 12` `LINT_GROUPS`; preserve `L150` `Math.min(12, availableParallelism())` UNCHANGED!)*
  3. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L354, L364`: `11 -> 12` `LINT_GROUPS` [keep `L360` UNCHANGED!]; `L545`: `cam: 49 -> 51`; `L1499`: comment `@sjcad/cam 50% (< 51%, Wave 35 ADR 047)`; `L1508-1509`: `48/52 -> 50/50`; `L1525`: `'thresholds.break 49.00%'` -> `'thresholds.break 51.00%'`; keep `kernel 60`, `interchange 50`, `leather 48`, `horology 70`, `assembly 67`, `125` shards, `120` Ph. 2A modules, `137` pure modules, `20` split files, and `shardStats` tests unchanged!)*
  4. `docs/handoffs/sessions/2026-12-19-wave-35-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/assembly/**`, `packages/{kernel,interchange,leather,horology,assembly}/stryker.config.json`, `packages/kernel/src/**`, `packages/cam/{src/**,tests/**,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 35 `Q-01` 6-package floor vector **`60 / 50 / 48 / 70 / 67 / 51`** (`@sjcad/cam 49% -> 51%` `+2 pp`) with a verified CLI exit-1 negative control (`50/50 < 51.00%`), preserve `125` shards / `120` Ph. 2A modules / `137` pure modules / `20` split files (`0` urgent splits), deliver the proactive **`Q-04` `11 -> 12` `app-src-worker` split** (`0` omitted / `0` duplicated across all `664` linted files, `L150` `Math.min(12, ...)` unchanged, cold & warm lint `< 10.50 s`, `0` warnings), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep strictly **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchet (`@sjcad/cam 49% -> 51%`):**
   - Update `packages/cam/stryker.config.json:48` (`"break": 49` -> `"break": 51`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L545` (`cam: 51`), locking exact vector `kernel: 60`, `interchange: 50`, `leather: 48`, `horology: 70`, `assembly: 67`, `cam: 51`.
     - Update the `@sjcad/cam` negative CLI control at **`L1499`** (comment), **`L1508-1509`** (`50` `'Killed'` / `50` `'Survived'`, proving `50.00% < 51.00%`), and **`L1525`** (`'thresholds.break 51.00%'`, `lowCamCli.status === 1`).
2. **Confirmed `0` Urgent Shard Splits:**
   - Do NOT edit `.github/workflows/mutation.yml` or `scripts/run-mutation-summary.mjs`.
3. **Proactive `Q-04` `11 -> 12` `app-src-worker` Split (`A31` §4.2):**
   - In `scripts/run-lint.mjs:61-76`, split `app-src-core` into:
     - `app-src-core` (`27` files, `packages/app/tsconfig.json`): replace `'packages/app/src/worker'` (`L70`) with `'packages/app/src/worker/cad-client.ts'`, `'packages/app/src/worker/horology-deflection.ts'`, `'packages/app/src/worker/protocol.ts'`.
     - `app-src-worker` (`1` file, `packages/app/tsconfig.worker.json`): `args: Object.freeze(['packages/app/src/worker/cad.worker.ts', '--max-warnings=0'])`.
   - Update JSDoc at `scripts/run-lint.mjs:13-20, L141` (`11 -> 12`), leaving **`L150` `Math.min(LINT_GROUPS.length, Math.max(4, Math.min(12, availableParallelism())))` UNCHANGED**!
   - Update `packages/kernel/tests/w11-group-q-tools.test.ts:354` (`toHaveLength(12)`) and `L364` (test title `11 -> 12 LINT_GROUPS`), keeping **`L360` UNCHANGED** and confirming `w11:364-427` passes `0` omitted / `0` duplicated across all `664` linted files!
4. **`Q-04`, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Run `/usr/bin/time -v npm run lint` (cold + warm) proving `12` groups run `< 10.50 s` (beating `v1.23.0` `10.79 s` cold / `10.42 s` warm, `0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 91.30%` headless / `>= 94.88%` Tier-A / `>= 86.24%` branches).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/assembly` (`67%` floor double-locked; Track B & Track C own Option B assembly bearings and `125 -> 127` shard wiring).
- Do not edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs:150` concurrency cap, application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/2026-12-19-wave-35-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (12 groups < 10.50 s, 0 warnings)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
TMPDIR=/var/tmp npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 4 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H31-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet & Fleet Stability Pass:** `packages/cam/stryker.config.json:48` is `"break": 51`, `.github/workflows/mutation.yml` and `scripts/run-mutation-summary.mjs` are `100%` untouched (`0` shard splits), and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 48 / 70 / 67 / 51`, proving `@sjcad/cam 50/50 < 51.00%` exits non-zero (`status === 1`), `125` shards, `120` Ph. 2A modules, `137` mutated files, and `20` split files.
2. **Proactive `Q-04` `11 -> 12` Split & Zero-Regression Pass:** `scripts/run-lint.mjs:61-76` cleanly splits `app-src-core` (`27` files) + `app-src-worker` (`cad.worker.ts`) with `L150` `Math.min(12, ...)` unchanged, `w11` proves `12` groups visit all `664` files (`0` omitted / `0` duplicated), cold/warm lint finishes `< 10.50 s` (`0` warnings), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0` (`0` `.corpus-cache/` tracked), and `P-18` is strictly `+0 B` vs Stage 0A (`<= 484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `4` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H31-T2` CERTIFIED PASS are recorded.
