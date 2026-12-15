# Wave 32 Phase 32A — Track A (`W32-Q01-ASSEMBLY-RATCHET`, `feat/wave-32-track-a`) — `Q-01` Upward Floor Ratchet (`@sjcad/assembly 64% -> 67%` `+3 pp`, Locking `60/50/47/65/67/49`), Confirmed `0` Urgent Shard Splits, `Q-04` `10`-Group Hold & `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 32A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 044](../../../decisions/044-wave-32-v1-21-architecture.md) §2 · [R35](../../../research/R35-wave-32-v1-21-scope.md) §6.1 · [A28](../../../analysis/A28-wave-32-p18-headroom-and-v1-21-metrology.md) §3–§4 & Brief `H28-T2` · [WAVE-32-MANIFEST.md](./WAVE-32-MANIFEST.md).
- **Empirical Grounding (CI Run [`49560975126`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49560975126) @ `ceda0ed` & `v1.20.0` `Q-04`):**
  - `@sjcad/assembly` surged **`+4.29 pp`** in Wave 31 to **`71.4826%`** (`8` shards, `killed = 4,974`, `TO = 132` [`1.8480%`], `scored = 7,143`, **`killed`-only `69.6346%`**). Ratcheting **`64% -> 67%` (`+3 pp`)** satisfies ALL THREE strict Hamilton timeout-safety invariants simultaneously: **`M/TO = 2.43×` (`>= 2.00×`)**, **`+2.6346 pp` (`+188.19` pure kills `>= +2.00 pp`) 100%-timeout-wipeout immunity**, and **`+4.4826 pp` (`+320.19` muts) total margin** + `477` extra undetected runway with `+0` Wave 32 assembly source modules (`68%` is explicitly declined as failing BOTH `M/TO = 1.88× < 2.00×` AND `killed`-only `+1.6346 pp < +2.00 pp`).
  - `@sjcad/leather` (`49.3894%`, `23` shards) **HOLDS at `47%`** ahead of Track B/C expanding `23 -> 25` shards (`119 -> 121` total), setting up a Wave 33 `47% -> 49%` leather ratchet. Other `4` packages hold (`kernel 60`, `interchange 50`, `horology 65`, `cam 49`).
  - **Confirmed `0` Urgent Shard Splits:** In live `119/119` `shardStats`, global fleet max dropped `-9.73 min` to **`assembly-schema-se3 = 1,510 s (25.17 min)`** — **`7.83 min` below the `33.0 min` watch** (`0` shards `>= 33 m`; split `cam-millturn-cy-{a,b} = 12.45 / 15.52 min`) -> **`0` edits to `.github/workflows/mutation.yml` or `scripts/run-mutation-summary.mjs`** (`119` shards, `114` Ph. 2A modules, `131` pure modules, `20` split files preserved until Track C)!
  - `Q-04` ESLint ran **`10.10 s` bench (`10,098 ms`) / `10.09 s` cold / `9.94 s` warm (`< 10.60 s` watch / `< 10.80 s` target)** across `640` linted files / `10` groups (exact live `domain-leather 85 -> 90 < domain-interchange 92`; `+0` on `#1` critical path `kernel-src-and-scripts 74` and `domain-horology-asm 83`) -> **HOLD `10` GROUPS (`0` edits to `scripts/run-lint.mjs`)**!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w32-track-a` on `feat/wave-32-track-a` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 3 files ONLY):**
  1. `packages/assembly/stryker.config.json` *(`L32`: `"break": 64` -> `"break": 67` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L544, 1493, 1610-1611, 1627`: `assembly: 64 -> 67`; update comment at `L1493`; CLI negative control `63/37 -> 66/34` & `'thresholds.break 64.00%' -> 'thresholds.break 67.00%'`; keep `kernel 60`, `interchange 50`, `leather 47`, `horology 65`, `cam 49`, `119` shards, `114` Ph. 2A modules, `131` pure modules, `20` split files, `shardStats` tests, and `10` `LINT_GROUPS` unchanged!)*
  3. `docs/handoffs/sessions/2026-12-15-wave-32-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/leather/**`, `packages/{kernel,interchange,leather,horology,cam}/stryker.config.json`, `packages/kernel/src/**`, `packages/assembly/{src/**,tests/**,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs` *(`Q-04` `10` groups HELD!)*, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 32 `Q-01` 6-package floor vector **`60 / 50 / 47 / 65 / 67 / 49`** (`@sjcad/assembly 64% -> 67%` `+3 pp`) with a verified CLI exit-1 negative control (`66% < 67.00%`), preserve `119` shards / `114` Ph. 2A modules / `131` pure modules / `20` split files (`0` urgent splits), verify `Q-04` `10`-group hold (`< 10.60 s` watch / `< 10.80 s` target, `0` warnings), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep strictly **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchet (`@sjcad/assembly 64% -> 67%`):**
   - Update `packages/assembly/stryker.config.json:32` (`"break": 64` -> `"break": 67`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L544` (`assembly: 67`), locking exact vector `kernel: 60`, `interchange: 50`, `leather: 47`, `horology: 65`, `assembly: 67`, `cam: 49`.
     - Update the comment at `L1493` and the `@sjcad/assembly` negative CLI control (`L1610-1611`, `L1627`) to feed `66` Killed / `34` Survived (`66.00% < 67.00%`) in `src/se3.ts`, asserting `lowAssemblyCli.status === 1` and `stderr` containing `'thresholds.break 67.00%'`.
2. **`Q-04` `10`-Group Hold, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Do NOT edit `scripts/run-lint.mjs` (`10` groups held, `<= 10` desktop / `=== 4` CI), `.github/workflows/mutation.yml`, or `scripts/run-mutation-summary.mjs`.
   - Run `/usr/bin/time -v npm run lint` (cold + warm) proving warm `< 10.60 s` watch / `< 10.80 s` target (`0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 87%` headless / `>= 93%` Tier-A).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/leather` (`47%` floor held; Track B & Track C own Option A leather closures and `119 -> 121` shard wiring).
- Do not edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs`, application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/2026-12-15-wave-32-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (10 groups held < 10.60 s watch / < 10.80 s)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 3 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H28-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet & Fleet Stability Pass:** `packages/assembly/stryker.config.json:32` is `"break": 67`, `.github/workflows/mutation.yml` and `scripts/run-mutation-summary.mjs` are `100%` untouched (`0` shard splits), and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 47 / 65 / 67 / 49`, proving `@sjcad/assembly 66% < 67.00%` exits non-zero (`status === 1`), `119` shards, `114` Ph. 2A modules, `131` mutated files, and `20` split files.
2. **`Q-04` Hold & Zero-Regression Pass:** `scripts/run-lint.mjs` is `100%` untouched (`10` groups held, `< 10.60 s` watch / `< 10.80 s` target, `0` warnings), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0` (`0` `.corpus-cache/` tracked), and `P-18` is strictly `+0 B` vs Stage 0A (`<= 484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `3` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H28-T2` CERTIFIED PASS are recorded.
