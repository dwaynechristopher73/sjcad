# Wave 30 Phase 30A — Track A (`W30-Q01-LEATHER-RATCHET`, `feat/wave-30-track-a`) — `Q-01` Upward Floor Ratchet (`@sjcad/leather 45% -> 47%` `+2 pp`, Locking `60/50/47/65/64/47`), Zero Urgent Shard Splits (`114` Shards / `19` Split Files Unchanged), `Q-04` `10`-Group Hold & `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 30A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 042](../../../decisions/042-wave-30-v1-19-architecture.md) §2 · [R33](../../../research/R33-wave-30-v1-19-scope.md) §1.2 · [A26](../../../analysis/A26-wave-30-p18-headroom-and-v1-19-metrology.md) §3–§4 & Brief `H26-T2` · [WAVE-30-MANIFEST.md](./WAVE-30-MANIFEST.md).
- **Empirical Grounding (CI Run [`49312649510`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49312649510) & `v1.18.0` `Q-04`):**
  - `@sjcad/leather` surged `+2.62 pp` in Wave 29 to **`49.3894%`** (`23` shards, `killed = 8,413`, `TO = 282` [`1.6018%`], `scored = 17,605`, **`killed`-only `47.7876%`**, `0.00 pp` drift across all 3 prior unchanged live CI runs). Ratcheting **`45% -> 47%` (`+2 pp`)** locks `76.3%` of Wave 29's surge at **`M/TO = 1.49×`** and **`+0.7876 pp` (`+138.65` pure kills) 100%-timeout-wipeout immunity** + `895` extra undetected runway with `+0` Wave 30 leather shards (`48%` is vetoed for failing `killed`-only at `-0.2124 pp` / `0.87×` M/TO).
  - `@sjcad/cam` (`48.8906%`, `23` shards, lowest of all `6` packages) **HOLDS at `47%`** ahead of Track B/C expanding `23 -> 25` shards (`114 -> 116` total), setting up a Wave 31 `47% -> 49%` CAM ratchet. Other `4` packages hold (`kernel 60`, `interchange 50`, `horology 65`, `assembly 64`).
  - **Zero Urgent Shard Splits (`114/114` Live `shardStats`):** Global slowest shard is `cam-backplot-b = 1,620 s (27.00 min)` — `6.00 min` below `33.0 min` watch and `11.00 min` below `38.0 min` cap — so Track A keeps `114` shards, `110` Ph. 2A modules, `127` mutated files, and `19` split files completely unchanged (`0` edits to `mutation.yml` or `run-mutation-summary.mjs`).
  - `Q-04` ESLint ran **`10.04 s` bench / `10.10 s` warm / `10.11 s` cold (`< 10.60 s` watch / `< 10.80 s` target, Max RSS `1.296–1.297 GiB`)** across `624` linted files / `10` groups (exact live `domain-cam = 49`, growing `49 -> 54`, STILL the smallest domain group; `+0` on `#1` critical path `kernel-src-and-scripts 74`) -> **HOLD `10` GROUPS (`0` edits to `scripts/run-lint.mjs`)**!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w30-track-a` on `feat/wave-30-track-a` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 3 files ONLY):**
  1. `packages/leather/stryker.config.json` *(`L59`: `"break": 45` -> `"break": 47` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L542` `leather: 45 -> 47`; `L1479` update comment `@sjcad/leather 46% (< 47%, Wave 30 ADR 042)`; `L1569-1570` update `44` Killed / `56` Survived -> `46` Killed / `54` Survived; `L1586` update `thresholds.break 45.00%` -> `thresholds.break 47.00%`; keep `kernel 60`, `interchange 50`, `horology 65`, `assembly 64`, `cam 47`, `114` shards, `L633` `110` Ph. 2A modules, `L974` `127` mutated files, `L975` `19` split files, `shardStats` tests, and `10` `LINT_GROUPS` unchanged!)*
  3. `docs/handoffs/sessions/2026-12-14-wave-30-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/cam/**`, `packages/{kernel,interchange,horology,assembly,cam}/stryker.config.json`, `packages/kernel/src/**`, `packages/leather/{src/**,tests/**,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs` *(`Q-04` `10` groups HELD!)*, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 30 `Q-01` 6-package floor vector **`60 / 50 / 47 / 65 / 64 / 47`** (`@sjcad/leather 45% -> 47%` `+2 pp`) with a verified CLI exit-1 negative control (`46% < 47.00%`), keep `114` shards / `110` Ph. 2A modules / `127` mutated files / `19` split files unchanged until Track C, verify `Q-04` `10`-group hold (`< 10.60 s` watch / `< 10.80 s` target, `0` warnings), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep strictly **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchet (`@sjcad/leather 45% -> 47%`):**
   - Update `packages/leather/stryker.config.json:59` (`"break": 45` -> `"break": 47`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L542` (`leather: 47`), locking exact vector `kernel: 60`, `interchange: 50`, `leather: 47`, `horology: 65`, `assembly: 64`, `cam: 47`.
     - Update the `@sjcad/leather` negative CLI control (`L1479`, `L1569-1570`, `L1586`) to feed `46` Killed / `54` Survived (`46.00% < 47.00%`) in `src/stitch-line.ts`, asserting `lowLeatherCli.status === 1` and `stderr` containing `'thresholds.break 47.00%'`.
2. **`Q-04` `10`-Group Hold, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Do NOT edit `scripts/run-lint.mjs` (`10` groups held, `<= 10` desktop / `=== 4` CI). Run `/usr/bin/time -v npm run lint` (cold + warm) proving warm `< 10.60 s` watch / `< 10.80 s` target (`0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 87%` headless / `>= 93%` Tier-A).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/cam` (`47%` floor held; Track B & Track C own Option C CAM code and `114 -> 116` shard wiring).
- Do not edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs`, application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/2026-12-14-wave-30-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (10 groups held < 10.60 s watch / < 10.80 s)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 482,500 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 3 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H26-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet Pass:** `packages/leather/stryker.config.json:59` is `"break": 47`, and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 47 / 65 / 64 / 47` and proving `@sjcad/leather 46% < 47.00%` exits non-zero (`status === 1`) while holding `114` shards / `110` Ph. 2A modules / `127` mutated files / `19` split files unchanged.
2. **`Q-04` Hold & Zero-Regression Pass:** `scripts/run-lint.mjs` is `100%` untouched (`10` groups held, `< 10.60 s` watch / `< 10.80 s` target, `0` warnings), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0` (`0` `.corpus-cache/` tracked), and `P-18` is strictly `+0 B` vs Stage 0A (`<= 482,500 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `3` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H26-T2` CERTIFIED PASS are recorded.
