# Wave 34 Phase 34A — Track A (`W34-Q01-HOROLOGY-RATCHET-AND-Q04-HOLD`, `feat/wave-34-track-a`) — `Q-01` Upward Floor Ratchet (`@sjcad/horology 65% -> 70%` `+5 pp` at `24.30×` Exact / `24.29×` Rounded M/TO, Locking `60/50/48/70/67/49`), Confirmed `0` Urgent Shard Splits, `Q-04` `11`-Group Hold (`0` Edits to `scripts/run-lint.mjs`) + `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 34A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 046](../../../decisions/046-wave-34-v1-23-architecture.md) §2 · [R37](../../../research/R37-wave-34-v1-23-scope.md) §6.1 · [A30](../../../analysis/A30-wave-34-p18-headroom-and-v1-23-metrology.md) §3–§4 & Brief `H30-T2` · [WAVE-34-MANIFEST.md](./WAVE-34-MANIFEST.md).
- **Empirical Grounding (CI Run [`50187492268`](https://github.com/dwaynechristopher73/sjcad/actions/runs/50187492268) @ `96eaf96` & Live `v1.22.0` `Q-04` Profiling):**
  - `@sjcad/horology` surged **`+5.71 pp`** in Wave 33 to **`73.3113%`** (`8` shards, `K = 3,759`, `TO = 7` [`0.1363%` — lowest timeout rate in the repo!], `scored = 5,137`, **`killed`-only `73.1750%`**). Ratcheting **`65% -> 70%` (`+5 pp`)** clears every strict Hamilton safety criterion: **`M/TO = 24.30×` exact (`24.29×` rounded display) `>= 2.00×`**, **`+3.3113 pp` (`+170.10` muts) total margin**, **`+3.1750 pp` (`+163.10` pure kills -> 100%-timeout-wipeout immunity)**, and **`243` extra undetected runway** (`71%` is conservatively declined at `167` runway on horology's small `5,137` denominator).
  - All other `5` packages are mathematically ineligible at `+1 pp` and **HOLD** (`kernel 60`, `interchange 50`, `leather 48`, `assembly 67`, `cam 49` ahead of Track B/C expanding `@sjcad/cam` `26 -> 28` shards).
  - **Confirmed `0` Urgent Shard Splits:** In live `123/123` `shardStats`, global fleet max is **`cam-backplot-b = 1,652 s (27.53 min)`** — **`5.47 min` below the `33.0 min` watch** (`0` shards `>= 33 m`) -> **`0` edits to `.github/workflows/mutation.yml` or `scripts/run-mutation-summary.mjs`** (`123` shards, `118` Ph. 2A modules, `135` pure modules, `20` split files preserved until Track C)!
  - **Binding `Q-04` `11`-Group Hold (`A30` §4.1):** Live `v1.22.0` (`fccf18b`) `Q-04` runs in **`10.23 s` cold / `10.22 s` warm (`< 10.60 s` watch / `< 10.80 s` target)** across `656` files / `11` groups (`0` warnings), with `domain-cam` at `54` files (`-> 59` in Wave 34, far off critical path `app-src-core`) -> **`0` edits to `scripts/run-lint.mjs` or `w11:354, 360, 364`**!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w34-track-a` on `feat/wave-34-track-a` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 3 files ONLY):**
  1. `packages/horology/stryker.config.json` *(`L33`: `"break": 65` -> `"break": 70` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L543`: `horology: 65 -> 70`; `L1560-1561`: `64` `'Killed'` / `36` `'Survived'` -> `69` `'Killed'` / `31` `'Survived'`; `L1577`: `'thresholds.break 65.00%'` -> `'thresholds.break 70.00%'`; keep `kernel 60`, `interchange 50`, `leather 48`, `assembly 67`, `cam 49`, `123` shards, `118` Ph. 2A modules, `135` pure modules, `20` split files, `shardStats` tests, and `11` `LINT_GROUPS` unchanged!)*
  3. `docs/handoffs/sessions/2026-12-18-wave-34-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/cam/**`, `packages/{kernel,interchange,leather,assembly,cam}/stryker.config.json`, `packages/kernel/src/**`, `packages/horology/{src/**,tests/**,vitest.stryker.config.ts}`, `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 34 `Q-01` 6-package floor vector **`60 / 50 / 48 / 70 / 67 / 49`** (`@sjcad/horology 65% -> 70%` `+5 pp`) with a verified CLI exit-1 negative control (`69/31 < 70.00%`), preserve `123` shards / `118` Ph. 2A modules / `135` pure modules / `20` split files (`0` urgent splits), confirm the `Q-04` `11`-group hold (`0` edits to `scripts/run-lint.mjs`, `< 10.60 s` watch / `< 10.80 s` target, `0` warnings), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep strictly **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchet (`@sjcad/horology 65% -> 70%`):**
   - Update `packages/horology/stryker.config.json:33` (`"break": 65` -> `"break": 70`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L543` (`horology: 70`), locking exact vector `kernel: 60`, `interchange: 50`, `leather: 48`, `horology: 70`, `assembly: 67`, `cam: 49`.
     - Update the `@sjcad/horology` negative CLI control at **`L1560-1561`** to feed `69` Killed / `31` Survived (`69.00% < 70.00%`) and **`L1577`** to assert `stderr` contains `'thresholds.break 70.00%'` (`lowHorologyCli.status === 1`).
2. **Confirmed `0` Urgent Shard Splits & `Q-04` `11`-Group Hold:**
   - Do NOT edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, or `scripts/run-lint.mjs`.
3. **`Q-04`, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Run `/usr/bin/time -v npm run lint` (cold + warm) confirming `11` groups run `< 10.60 s` watch / `< 10.80 s` target (`0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 91.23%` headless / `>= 94.88%` Tier-A / `>= 86.24%` branches).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/cam` (`49%` floor held; Track B & Track C own Option C CAM holemaking and `123 -> 125` shard wiring).
- Do not edit `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/2026-12-18-wave-34-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (11 groups < 10.60 s watch / < 10.80 s)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 3 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H30-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet & Fleet Stability Pass:** `packages/horology/stryker.config.json:33` is `"break": 70`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, and `scripts/run-lint.mjs` are `100%` untouched (`0` shard splits, `11` `LINT_GROUPS` held), and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 48 / 70 / 67 / 49`, proving `@sjcad/horology 69/31 < 70.00%` exits non-zero (`status === 1`), `123` shards, `118` Ph. 2A modules, `135` mutated files, and `20` split files.
2. **`Q-04` Hold & Zero-Regression Pass:** Warm lint finishes `< 10.60 s` watch / `< 10.80 s` target (`0` warnings across `11` groups), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0` (`0` `.corpus-cache/` tracked), and `P-18` is strictly `+0 B` vs Stage 0A (`<= 484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `3` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H30-T2` CERTIFIED PASS are recorded.
