# Wave 29 Phase 29A — Track A (`W29-Q01-HOROLOGY-RATCHET`, `feat/wave-29-track-a`) — `Q-01` Upward Floor Ratchet (`@sjcad/horology 59% -> 65%` `+6 pp`, Locking `60/50/45/65/64/47`), Zero Urgent Shard Splits (`112` Shards / `19` Split Files Unchanged), `Q-04` `10`-Group Hold & `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 29A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 041](../../../decisions/041-wave-29-v1-18-architecture.md) §2 · [R32](../../../research/R32-wave-29-v1-18-scope.md) §2.3 · [A25](../../../analysis/A25-wave-29-p18-headroom-and-v1-18-metrology.md) §3–§4 & Brief `H25-T2` · [WAVE-29-MANIFEST.md](./WAVE-29-MANIFEST.md).
- **Empirical Grounding (CI Run [`49206129008`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49206129008) & `v1.17.0` `Q-04`):**
  - `@sjcad/horology` surged `+6.45 pp` to **`67.6040%`** (`6` shards, `killed = 2,400`, `TO = 4` [`0.1125%`], `scored = 3,556`, **`killed`-only `67.4916%`**, `0` TO on BOTH new Wave 28 shards!). Ratcheting **`59% -> 65%` (`+6 pp`)** locks `93.0%` of Wave 28's surge at **`M/TO = 23.15×`** and **`+2.4916 pp` (`+88.60` pure kills) 100%-timeout-wipeout immunity** with `+0` Wave 29 horology shards (`66%` is vetoed for `< 2.00 pp` margin after a single 6-shard run).
  - `@sjcad/leather` (`46.7687%`, `21` shards, `3rd` consecutive zero-drift live CI run) **HOLDS at `45%`** ahead of Track B/C expanding `21 -> 23` shards (`112 -> 114` total), setting up a Wave 30 `45% -> 47%` Leather ratchet. Other 4 packages hold (`kernel 60`, `interchange 50`, `assembly 64`, `cam 47`).
  - **Zero Urgent Shard Splits (`112/112` Live `shardStats`):** Global slowest shard is `leather-stitching-engines = 1,692 s (28.20 min)` — `4.80 min` below `33.0 min` watch and `9.80 min` below `38.0 min` cap — so Track A keeps `112` shards, `108` Ph. 2A modules, `125` mutated files, and `19` split files completely unchanged (`0` edits to `mutation.yml` or `run-mutation-summary.mjs`).
  - `Q-04` ESLint ran **`9.95 s` bench / `9.92 s` warm (`< 10.60 s` watch / `< 10.80 s` target, Max RSS `1.289 GiB`)** across `616` linted files / `10` groups (`domain-leather` holds `80` linted files, growing `80 -> 85`, still `< domain-interchange 92`; `+0` on `#1` critical path `kernel-src-and-scripts 74`) -> **HOLD `10` GROUPS (`0` edits to `scripts/run-lint.mjs`)**!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w29-track-a` on `feat/wave-29-track-a` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 3 files ONLY):**
  1. `packages/horology/stryker.config.json` *(`L31`: `"break": 59` -> `"break": 65` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L543` `horology: 59 -> 65`; `L1477` update comment `@sjcad/horology 64% (< 65%, Wave 29 ADR 041)`; `L1540-1541` update `58` Killed / `42` Survived -> `64` Killed / `36` Survived; `L1557` update `thresholds.break 59.00%` -> `thresholds.break 65.00%`; keep `kernel 60`, `interchange 50`, `leather 45`, `assembly 64`, `cam 47`, `112` shards, `L633` `108` Ph. 2A modules, `L972` `125` mutated files, `L973` `19` split files, `shardStats` tests, and `10` `LINT_GROUPS` unchanged!)*
  3. `docs/handoffs/sessions/2026-12-14-wave-29-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/leather/**`, `packages/{kernel,interchange,leather,assembly,cam}/stryker.config.json`, `packages/kernel/src/**`, `packages/horology/{src/**,tests/**,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs` *(`Q-04` `10` groups HELD!)*, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 29 `Q-01` 6-package floor vector **`60 / 50 / 45 / 65 / 64 / 47`** (`@sjcad/horology 59% -> 65%` `+6 pp`) with a verified CLI exit-1 negative control (`64% < 65.00%`), keep `112` shards / `108` Ph. 2A modules / `125` mutated files / `19` split files unchanged until Track C, verify `Q-04` `10`-group hold (`< 10.60 s` watch / `< 10.80 s` target, `0` warnings), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep strictly **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchet (`@sjcad/horology 59% -> 65%`):**
   - Update `packages/horology/stryker.config.json:31` (`"break": 59` -> `"break": 65`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L543` (`horology: 65`), locking exact vector `kernel: 60`, `interchange: 50`, `leather: 45`, `horology: 65`, `assembly: 64`, `cam: 47`.
     - Update the `@sjcad/horology` negative CLI control (`L1477`, `L1540-1541`, `L1557`) to feed `64` Killed / `36` Survived (`64.00% < 65.00%`) in `src/involute-gear.ts`, asserting `lowHorologyCli.status === 1` and `stderr` containing `'thresholds.break 65.00%'`.
2. **`Q-04` `10`-Group Hold, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Do NOT edit `scripts/run-lint.mjs` (`10` groups held, `<= 10` desktop / `=== 4` CI). Run `/usr/bin/time -v npm run lint` (cold + warm) proving warm `< 10.60 s` watch / `< 10.80 s` target (`0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 87%` headless / `>= 93%` Tier-A).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/leather` (`45%` floor held; Track B & Track C own Option A leather code and `112 -> 114` shard wiring).
- Do not edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs`, application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/2026-12-14-wave-29-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (10 groups held < 10.60 s watch / < 10.80 s)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 482,500 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 3 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H25-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet Pass:** `packages/horology/stryker.config.json:31` is `"break": 65`, and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 45 / 65 / 64 / 47` and proving `@sjcad/horology 64% < 65.00%` exits non-zero (`status === 1`) while holding `112` shards / `108` Ph. 2A modules / `125` mutated files / `19` split files unchanged.
2. **`Q-04` Hold & Zero-Regression Pass:** `scripts/run-lint.mjs` is `100%` untouched (`10` groups held, `< 10.60 s` watch / `< 10.80 s` target, `0` warnings), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0` (`0` `.corpus-cache/` tracked), and `P-18` is strictly `+0 B` vs Stage 0A (`<= 482,500 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `3` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H25-T2` CERTIFIED PASS are recorded.
