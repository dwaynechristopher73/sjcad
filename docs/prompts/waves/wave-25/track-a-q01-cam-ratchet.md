# Wave 25 Phase 25A — Track A (`W25-Q01-CAM-RATCHET`, `feat/wave-25-track-a`) — Unconditional `Q-01` Upward Ratchet (`@sjcad/cam 42% -> 46%`, Locking `60/50/42/41/61/46`), `Q-04` 9-Group Hold & `+0 B` WASM Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 25A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 037](../../../decisions/037-wave-25-v1-14-architecture.md) §2 · [R28](../../../research/R28-wave-25-v1-14-scope.md) §4.3 · [A21](../../../analysis/A21-wave-25-p18-headroom-and-v1-14-metrology.md) §2–§3 & Brief `H21-T2` · [WAVE-25-MANIFEST.md](./WAVE-25-MANIFEST.md).
- **Empirical Grounding (CI Run [`48700560129`](https://github.com/dwaynechristopher73/sjcad/actions/runs/48700560129)):** `@sjcad/cam` surged `+5.23 pp` in Wave 24 to **`48.8906%`** (`8,318` killed, `165` timeout, `17,351` scored, `killed`-only **`47.9396%`**, `TO = 0.9510%`). Ratcheting `42% -> 46%` (`+4 pp`) yields `+2.89 pp` (`+501.54` muts) total cushion, **`M/TO = 3.04× >= 3.00×`**, and `+1.94 pp` (`+336.54` muts) pure `killed`-only immunity. `@sjcad/horology` (`42.81%`, `1,322` scored) **HOLDS at `41%`** ahead of Track C doubling `2 -> 4` shards. `Q-04` ESLint **HOLDS at `9` groups** (`10.55 s` warm `< 10.8 s`, CI PSS `3.278 GB << 5.5 GB`) — **NO `Q-04` split in Track A!**

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w25-track-a` on `feat/wave-25-track-a` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 3 files ONLY):**
  1. `packages/cam/stryker.config.json` *(`L44`: `"break": 42` -> `"break": 46` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L524`: `cam: 42` -> `cam: 46`; `L1402-1428`: update `@sjcad/cam` negative CLI control from `41` Killed / `59` Survived vs `thresholds.break 42.00%` to `45` Killed / `55` Survived vs `thresholds.break 46.00%` asserting exit code `1`; hold `kernel 60`, `interchange 50`, `leather 42`, `horology 41`, `assembly 61`, `9` `LINT_GROUPS`, and `103` shards / `117` files unchanged!)*
  3. `docs/handoffs/sessions/<YYYY-MM-DD>-wave-25-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `scripts/run-lint.mjs` (`HOLD AT 9 GROUPS`!), `packages/{kernel,interchange,leather,horology,assembly}/stryker.config.json`, `packages/horology/**`, `packages/cam/{src/**,tests/**,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Lock the binding Wave 25 `Q-01` 6-package floor vector **`60 / 50 / 42 / 41 / 61 / 46`** (`@sjcad/cam 42% -> 46%`) with CLI negative-control proof, verify `Q-04` stays healthy at `9` groups (`< 10.8 s` warm, `0` warnings), confirm `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchet (`@sjcad/cam 42% -> 46%`):**
   - In `packages/cam/stryker.config.json:44`, update `"break": 42` to `"break": 46`.
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L524` expected floor map entry `cam: 42` -> `cam: 46` (verifying `kernel: 60`, `interchange: 50`, `leather: 42`, `horology: 41`, `assembly: 61`, `cam: 46`).
     - Update the `@sjcad/cam` negative CLI test (`L1402-1428`) to feed `45` Killed / `55` Survived (`45.00% < 46.00%`) in `src/turning/turning-2axis.ts` and assert `lowCamCli.status === 1` and `lowCamCli.stderr` contains `'thresholds.break 46.00%'`.
     - Do **not** touch `103`-shard / `117`-module assertions (owned by Track C).
2. **`Q-04` 9-Group Measurement & Memory Audit (Read-Only):**
   - Leave `scripts/run-lint.mjs` completely untouched (`9` groups, `581` linted files, `0` omitted, `0` duplicated, `0` warnings).
   - Measure warm wall time and peak RSS via `/usr/bin/time -v npm run lint` verifying `< 10.8 s` target (`< 11.8 s` hard cap) and 2-vCPU CI `maxConcurrency === 4` PSS bound `< 5.5 GB`.
3. **Read-Only `Q-02` & Cached Desktop Corpora Zero-Regression Guard:**
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 87%` headless / `>= 93%` Tier-A).
   - Run cached desktop corpora replay (read-only — never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not split `Q-04` ESLint (`HOLD AT 9 GROUPS`).
- Do not touch `@sjcad/horology` (`41%` floor held; Track B & Track C own horology code and `103 -> 105` shard wiring).
- Do not modify application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-25-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint
npm run test:coverage
# Read-only cached desktop corpora replay (X-03, F-02, X-05) without committing .corpus-cache/
node packages/kernel/scripts/replay-corpora.mjs
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,500 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ files tracked & only 3 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H21-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet Pass:** `packages/cam/stryker.config.json:44` is `"break": 46`, `w11-group-q-tools.test.ts` passes with `60 / 50 / 42 / 41 / 61 / 46` and proves `@sjcad/cam 45% < 46.00%` exits non-zero, while `103` shards / `117` files and `scripts/run-lint.mjs` (`9` groups) remain untouched.
2. **Zero-Regression Systems Pass:** `npm run verify` passes (`0` warnings), warm `Q-04 < 10.8 s`, `Q-02` green, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0`, and `P-18` is strictly `+0 B` vs Stage 0A (`4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `3` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H21-T2` CERTIFIED PASS are recorded.
