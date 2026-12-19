# Wave 36 Phase 36A — Track A (`W36-Q01-ASSEMBLY-RATCHET`, `feat/wave-36-track-a`) — `Q-01` Upward Floor Ratchet (`@sjcad/assembly 67% -> 69%` `+2 pp` at `3.06×` M/TO, Locking `60/50/48/70/69/51`), Confirmed `0` Urgent Shard Splits, `Q-04` `12`-Group Hold (`0` Edits to `scripts/run-lint.mjs`) + `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 36A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 048](../../../decisions/048-wave-36-v1-25-architecture.md) §2 · [R39](../../../research/R39-wave-36-leather-watch-strap-bombe-taper-skive-bench.md) §1.1, §3.1 · [A32](../../../analysis/A32-wave-36-p18-headroom-and-v1-25-metrology.md) §3–§4, §5.3 Rec. #3 & Brief `H32-T2` · [WAVE-36-MANIFEST.md](./WAVE-36-MANIFEST.md).
- **Empirical Grounding (CI Run [`50500324217`](https://github.com/dwaynechristopher73/sjcad/actions/runs/50500324217) @ `b5760ee` & Live `v1.24.0` `Q-04` Profiling):**
  - `@sjcad/assembly` surged **`+2.50 pp`** in Wave 35 to **`73.9786%`** (`10` shards, `K = 6,092`, `TO = 137` [`1.6271%`], `scored = 8,420`, **`killed`-only `72.3515%`**). Ratcheting **`67% -> 69%` (`+2 pp`)** clears every strict Hamilton safety criterion: **`M/TO = 3.06× >= 2.00×`**, **`+4.9786 pp` (`+419.20` muts) total margin**, **`+3.3515 pp` (`+282.20` pure kills -> 100%-timeout-wipeout immunity)**, **`607` extra undetected runway**, and strict 6-wave unbroken Monotonic Net-Headroom Law (`+2 pp <= +2.50 pp` gain; `70%` is conservatively declined on a single CI run; `71%` is mathematically vetoed at `1.83×`).
  - All other `5` packages **HOLD** (`kernel 60`, `interchange 50`, **`leather 48` DOUBLE-LOCKED HOLD**: `49%` fails `M/TO >= 2.00×` at `1.46×` AND Wave 36 Track B/C expands `@sjcad/leather 25 -> 27` shards, `horology 70`, and `cam 51`).
  - **Confirmed `0` Urgent Shard Splits:** In live `127/127` `shardStats`, global fleet max is **`cam-backplot-b = 1,643 s (27.38 min)`** — **`5.62 min` below the `33.0 min` watch** (`0` shards `>= 33 m`) -> **`0` edits to `.github/workflows/mutation.yml` or `scripts/run-mutation-summary.mjs`** (`127` shards, `122` Ph. 2A modules, `139` pure modules, `20` split files preserved until Track C)!
  - **Binding `Q-04` `12`-Group Hold (`A32` §4.1):** Wave 35's proactive `app-src-worker` split dropped live `Q-04` to **`9.91 s` cold / `9.87 s` warm (`bench 10.13 s`)** across `672` files / `12` groups (`< 10.50 s` watch). Hold `Q-04` at `12` groups with **`0` edits to `scripts/run-lint.mjs` or `w11:354, 360, 364`**!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w36-track-a` on `feat/wave-36-track-a` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 3 files ONLY):**
  1. `packages/assembly/stryker.config.json` *(`L34`: `"break": 67` -> `"break": 69` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L544`: `assembly: 67 -> 69`; `L1501`: comment `@sjcad/assembly 68% (< 69%, Wave 36 ADR 048)`; `L1618-1619`: `66/34 -> 68/32`; `L1635`: `'thresholds.break 67.00%'` -> `'thresholds.break 69.00%'`; keep `kernel 60`, `interchange 50`, `leather 48`, `horology 70`, `cam 51`, `12` `LINT_GROUPS` [`L354, 360, 364`], `127` shards, `122` Ph. 2A modules, `139` pure modules, `20` split files, and `shardStats` tests unchanged!)*
  3. `docs/handoffs/sessions/2026-12-19-wave-36-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/leather/**`, `packages/{kernel,interchange,leather,horology,cam}/stryker.config.json`, `packages/kernel/src/**`, `packages/assembly/{src/**,tests/**,vitest.stryker.config.ts}`, `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 36 `Q-01` 6-package floor vector **`60 / 50 / 48 / 70 / 69 / 51`** (`@sjcad/assembly 67% -> 69%` `+2 pp`) with a verified CLI exit-1 negative control (`68/32 < 69.00%`), preserve `127` shards / `122` Ph. 2A modules / `139` pure modules / `20` split files (`0` urgent splits), preserve the `12`-group `Q-04` lint setup (`0` edits to `scripts/run-lint.mjs` or `w11:354, 360, 364`, cold & warm lint `< 10.50 s`, `0` warnings), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep strictly **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchet (`@sjcad/assembly 67% -> 69%`, Hamilton Reconciliation #3):**
   - Update `packages/assembly/stryker.config.json:34` (`"break": 67` -> `"break": 69`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L544` (`assembly: 69`), locking exact vector `kernel: 60`, `interchange: 50`, `leather: 48`, `horology: 70`, `assembly: 69`, `cam: 51`.
     - Update the `@sjcad/assembly` negative CLI control at **`L1501`** (comment `@sjcad/assembly 68% (< 69%, Wave 36 ADR 048)`), **`L1618-1619`** (`68` `'Killed'` / `32` `'Survived'`, proving `68.00% < 69.00%`), and **`L1635`** (`'thresholds.break 69.00%'`, `lowAssemblyCli.status === 1`).
2. **Confirmed `0` Urgent Shard Splits & `Q-04` `12`-Group Hold:**
   - Do NOT edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs`, or `w11:354, 360, 364`.
3. **`Q-04`, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Run `/usr/bin/time -v npm run lint` (cold + warm) confirming `12` groups run `< 10.50 s` (`0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 91.35%` headless / `>= 94.88%` Tier-A / `>= 86.24%` branches).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/leather` (`48%` floor double-locked; Track B & Track C own Option A leather watch-strap bench and `127 -> 129` shard wiring).
- Do not edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs`, application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/2026-12-19-wave-36-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (12 groups < 10.50 s, 0 warnings)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
TMPDIR=/var/tmp npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 3 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H32-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet & Fleet Stability Pass:** `packages/assembly/stryker.config.json:34` is `"break": 69`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, and `scripts/run-lint.mjs` are `100%` untouched (`0` shard splits, `12` `LINT_GROUPS` held), and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 48 / 70 / 69 / 51`, proving `@sjcad/assembly 68/32 < 69.00%` exits non-zero (`status === 1`), `127` shards, `122` Ph. 2A modules, `139` mutated files, and `20` split files.
2. **`Q-04` Hold & Zero-Regression Pass:** Cold and warm `npm run lint` finish `< 10.50 s` (`0` warnings), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0` (`0` `.corpus-cache/` tracked), and `P-18` is strictly `+0 B` vs Stage 0A (`<= 484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `3` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H32-T2` CERTIFIED PASS are recorded.
