# Wave 33 Phase 33A — Track A (`W33-Q01-LEATHER-RATCHET-AND-Q04-SPLIT`, `feat/wave-33-track-a`) — `Q-01` Upward Floor Ratchet (`@sjcad/leather 47% -> 48%` `+1 pp`, Locking `60/50/48/65/67/49`), Confirmed `0` Urgent Shard Splits, Proactive `Q-04` `10 -> 11` Split (`domain-horology` + `domain-assembly`) & `scripts/run-lint.mjs:146` `10 -> 12` Concurrency Raise + `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 33A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 045](../../../decisions/045-wave-33-v1-22-architecture.md) §2 · [R36](../../../research/R36-wave-33-v1-22-scope.md) §6.1 · [A29](../../../analysis/A29-wave-33-p18-headroom-and-v1-22-metrology.md) §3–§4 & Brief `H29-T2` · [WAVE-33-MANIFEST.md](./WAVE-33-MANIFEST.md).
- **Empirical Grounding (CI Run [`49706073630`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49706073630) @ `d3f2c2a` & Live `v1.21.0` `Q-04` Profiling):**
  - `@sjcad/leather` lifted **`+1.83 pp`** in Wave 32 to **`51.2170%`** (`25` shards, `killed = 9,228`, `TO = 283` [`1.5240%`], `scored = 18,570`, **`killed`-only `49.6931%`**). Ratcheting **`47% -> 48%` (`+1 pp`)** satisfies strict Hamilton timeout-safety criteria: **`M/TO = 2.11×` (`>= 2.00×`)**, **`+3.2170 pp` (`+597.40` muts) total margin**, **`+1.6931 pp` (`+314.40` pure kills -> 100%-timeout-wipeout immunity)**, and `1,244` extra undetected runway with `+0` Wave 33 leather source modules (**`49%` is explicitly declined** at `M/TO = 1.45× < 2.00×` and `killed`-only `+0.6931 pp` across `283` legacy timeouts).
  - `@sjcad/horology` (`67.6040%`, `6` shards, `5th` zero-drift CI run, `TO = 4`) **HOLDS at `65%`** ahead of Track B/C expanding `6 -> 8` shards (`121 -> 123` total), setting up a Wave 34 `65% -> 69%/70%` horology ratchet. Other `4` packages hold (`kernel 60`, `interchange 50`, `assembly 67`, `cam 49`).
  - **Confirmed `0` Urgent Shard Splits:** In live `121/121` `shardStats`, global fleet max is **`leather-patterns-stitch = 1,790 s (29.83 min)`** — **`3.17 min` below the `33.0 min` watch** (`0` shards `>= 33 m`) -> **`0` edits to `.github/workflows/mutation.yml` or `scripts/run-mutation-summary.mjs`** (`121` shards, `116` Ph. 2A modules, `133` pure modules, `20` split files preserved until Track C)!
  - **Proactive `Q-04` `10 -> 11` Split & `L146` `10 -> 12` Raise (`A29` §4.2):** Live per-group profiling inside `/var/tmp/sjcad-w33-plan` proved `domain-horology-asm` (`83` files = `51` horology + `32` assembly) is ALREADY `#3` slowest at `9.732 s` cold / `9.376 s` warm (`+1.12 s` slower than `92`-file `domain-interchange`) because it is the **last remaining multi-`tsconfig` group**, and Wave 33 Option D adds `+5` horology files (`83 -> 88 > 85`). Splitting into `domain-horology` + `domain-assembly` (`10 -> 11`) AND simultaneously raising `scripts/run-lint.mjs:146` `Math.min(10, availableParallelism()) -> Math.min(12, availableParallelism())` prevents 11th-group serialization (`~13.8 s` failure!), keeps 2-vCPU CI capped at `4`, and reserves `1` spare concurrency slot (`11 / 12`)!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w33-track-a` on `feat/wave-33-track-a` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 4 files ONLY):**
  1. `packages/leather/stryker.config.json` *(`L61`: `"break": 47` -> `"break": 48` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `scripts/run-lint.mjs` *(`L13, L45-48, L137, L146`: replace `domain-horology-asm` with `domain-horology` [`'packages/horology', '--max-warnings=0'`] + `domain-assembly` [`'packages/assembly', '--max-warnings=0'`] (`10 -> 11` groups), AND raise `L146` `Math.min(10, availableParallelism())` -> `Math.min(12, availableParallelism())`)*
  3. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L354, 360, 364`: `toHaveLength(11)`, `'Math.min(LINT_GROUPS.length, Math.max(4, Math.min(12, availableParallelism())))'`, test title `11 LINT_GROUPS`; `L542, 1495, 1585-1586, 1602`: `leather: 47 -> 48`, comment update, CLI negative control `46/54 -> 47/53` & `'thresholds.break 47.00%' -> 'thresholds.break 48.00%'`; keep `kernel 60`, `interchange 50`, `horology 65`, `assembly 67`, `cam 49`, `121` shards, `116` Ph. 2A modules, `133` pure modules, `20` split files, and `shardStats` tests unchanged!)*
  4. `docs/handoffs/sessions/2026-12-16-wave-33-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/horology/**`, `packages/{kernel,interchange,horology,assembly,cam}/stryker.config.json`, `packages/kernel/src/**`, `packages/leather/{src/**,tests/**,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 33 `Q-01` 6-package floor vector **`60 / 50 / 48 / 65 / 67 / 49`** (`@sjcad/leather 47% -> 48%` `+1 pp`) with a verified CLI exit-1 negative control (`47% < 48.00%`), preserve `121` shards / `116` Ph. 2A modules / `133` pure modules / `20` split files (`0` urgent splits), execute the proactive `Q-04` `10 -> 11` split (`domain-horology` + `domain-assembly`) and `scripts/run-lint.mjs:146` `10 -> 12` concurrency raise (`< 10.60 s` watch / `< 10.80 s` target, `0` warnings, `0` omitted / `0` duplicated files), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep strictly **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchet (`@sjcad/leather 47% -> 48%`):**
   - Update `packages/leather/stryker.config.json:61` (`"break": 47` -> `"break": 48`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L542` (`leather: 48`), locking exact vector `kernel: 60`, `interchange: 50`, `leather: 48`, `horology: 65`, `assembly: 67`, `cam: 49`.
     - Update the comment at `L1495` and the `@sjcad/leather` negative CLI control (`L1585-1586`, `L1602`) to feed `47` Killed / `53` Survived (`47.00% < 48.00%`) in `src/stitch-line.ts`, asserting `lowLeatherCli.status === 1` and `stderr` containing `'thresholds.break 48.00%'`.
2. **Proactive `Q-04` `10 -> 11` Split (`domain-horology` + `domain-assembly`) & `scripts/run-lint.mjs:146` `10 -> 12` Raise:**
   - Update `scripts/run-lint.mjs:13` (JSDoc `10 -> 11` groups), `L45-48` (split `domain-horology-asm` into `domain-horology` targeting `'packages/horology'` and `domain-assembly` targeting `'packages/assembly'`, both with `'--max-warnings=0'`), `L137` (JSDoc `<= 12` desktop workers), and `L146` (`Math.min(10, availableParallelism())` -> `Math.min(12, availableParallelism())`).
   - Update `packages/kernel/tests/w11-group-q-tools.test.ts:354` (`toHaveLength(11)`), `L360` (`'Math.min(LINT_GROUPS.length, Math.max(4, Math.min(12, availableParallelism())))'`), and `L364` (test title `11 LINT_GROUPS`).
   - Do NOT edit `.github/workflows/mutation.yml` or `scripts/run-mutation-summary.mjs`.
3. **`Q-04`, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Run `/usr/bin/time -v npm run lint` (cold + warm) proving `11` groups run `< 10.60 s` watch / `< 10.80 s` target (`0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 87%` headless / `>= 93%` Tier-A).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/horology` (`65%` floor held; Track B & Track C own Option D horology complications and `121 -> 123` shard wiring).
- Do not edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/2026-12-16-wave-33-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (11 groups < 10.60 s watch / < 10.80 s)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 4 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H29-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet & Fleet Stability Pass:** `packages/leather/stryker.config.json:61` is `"break": 48`, `.github/workflows/mutation.yml` and `scripts/run-mutation-summary.mjs` are `100%` untouched (`0` shard splits), and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 48 / 65 / 67 / 49`, proving `@sjcad/leather 47% < 48.00%` exits non-zero (`status === 1`), `121` shards, `116` Ph. 2A modules, `133` mutated files, and `20` split files.
2. **Proactive `Q-04` Split & Zero-Regression Pass:** `scripts/run-lint.mjs` splits `domain-horology` + `domain-assembly` (`11` groups, `0` omitted / `0` duplicated proved by `w11:364`) and sets `L146` `Math.min(12, availableParallelism())`, warm lint finishes `< 10.60 s` watch / `< 10.80 s` target (`0` warnings), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0` (`0` `.corpus-cache/` tracked), and `P-18` is strictly `+0 B` vs Stage 0A (`<= 484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `4` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H29-T2` CERTIFIED PASS are recorded.
