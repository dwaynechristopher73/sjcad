# Wave 31 Phase 31A — Track A (`W31-Q01-CAM-RATCHET`, `feat/wave-31-track-a`) — `Q-01` Upward Floor Ratchet (`@sjcad/cam 47% -> 49%` `+2 pp`, Locking `60/50/47/65/64/49`), Proactive `cam-millturn-cy` Split at `@generateAxialBoltCircleOp` (`19 -> 20` Split Files, `116 -> 117` Shards), `Q-04` `10`-Group Hold & `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 31A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 043](../../../decisions/043-wave-31-v1-20-architecture.md) §2 · [R34](../../../research/R34-wave-31-v1-20-scope.md) §6.1 · [A27](../../../analysis/A27-wave-31-p18-headroom-and-v1-20-metrology.md) §3–§4 & Brief `H27-T2` · [WAVE-31-MANIFEST.md](./WAVE-31-MANIFEST.md).
- **Empirical Grounding (CI Run [`49466667543`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49466667543) @ `a22855b` & `v1.19.0` `Q-04`):**
  - `@sjcad/cam` surged **`+2.99 pp`** in Wave 30 to **`51.8839%`** (`25` shards, `killed = 9,473`, `TO = 180` [`0.9675%`], `scored = 18,605`, **`killed`-only `50.9164%`**). Ratcheting **`47% -> 49%` (`+2 pp`)** locks `66.9%` of Wave 30's surge at **`M/TO = 2.98×`**, **`+2.8839 pp` (`+536.55` muts) total margin**, and **`+1.9164 pp` (`+356.55` pure kills) 100%-timeout-wipeout immunity** + `1,095` extra undetected runway with `+0` Wave 31 CAM source modules (`50%` declined as sub-`2.00 pp` margin [`+1.8839 pp`]; `51%` vetoed at `-0.0836 pp` `killed`-only / `0.91×` M/TO).
  - `@sjcad/assembly` (`67.1901%`, `6` shards) **HOLDS at `64%`** ahead of Track B/C expanding `6 -> 8` shards (`117 -> 119` total), setting up a Wave 32 `64% -> 67%/68%` assembly ratchet. Other `4` packages hold (`kernel 60`, `interchange 50`, `leather 47`, `horology 65`).
  - **Proactive `cam-millturn-cy` Split (`34.90 min > 33.0 min` Watch):** In live `116/116` `shardStats`, `cam-millturn-cy` ran **`2,094 s (34.90 min)`**, crossing the `33.0 min` watch by `+1.90 min` (only `3.10 min` below the `38.0 min` cap, while `#2` `interchange-2d-drawing-layout` was `25.75 min`). Splitting `cam-millturn-cy` cleanly at verified symbolic anchor **`@generateAxialBoltCircleOp`** (`packages/cam/src/turning/millturn-cy.ts:321-322`) cuts global fleet max from `34.90 min -> 25.75 min`, advancing `19 -> 20` split files and `116 -> 117` shards in Track A (`112` Ph. 2A modules & `129` mutated files unchanged until Track C) with zero overlap with Track B (`Track A ∩ Track B = ∅`)!
  - `Q-04` ESLint ran **`9.84 s` bench / `9.85 s` cold / `9.89 s` warm (`< 10.60 s` watch / `< 10.80 s` target)** across `632` linted files / `10` groups (exact live `domain-horology-asm = 78 -> 83`, still `< domain-leather 85 < domain-interchange 92`; `+0` on `#1` critical path `kernel-src-and-scripts 74`) -> **HOLD `10` GROUPS (`0` edits to `scripts/run-lint.mjs`)**!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w31-track-a` on `feat/wave-31-track-a` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 5 files ONLY):**
  1. `packages/cam/stryker.config.json` *(`L46`: `"break": 47` -> `"break": 49` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `.github/workflows/mutation.yml` *(`L1, L12, L586-590, L741`: replace `cam-millturn-cy` with `cam-millturn-cy-a` [`mutate: 'src/turning/millturn-schema.ts,src/turning/millturn-cy.ts:1-@generateAxialBoltCircleOp'`] & `cam-millturn-cy-b` [`mutate: 'src/turning/millturn-cy.ts:@generateAxialBoltCircleOp-999999'`]; update `116 -> 117` in title, input description, and merge step; preserve `shard-meta.json` POSIX timer!)*
  3. `scripts/run-mutation-summary.mjs` *(`L171`: replace `'cam-millturn-cy'` with `'cam-millturn-cy-a'`, `'cam-millturn-cy-b'`)*
  4. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L536-537, 545, 755, 763, 774, 781, 977, 989, 1013, 1481, 1490-1491, 1507, 1820, 1823, 1826, 1882-1885`: `cam: 47 -> 49`; CLI negative control `46/54 -> 48/52` & `'thresholds.break 47.00%' -> 'thresholds.break 49.00%'`; `'cam-millturn-cy' -> 'cam-millturn-cy-a', 'cam-millturn-cy-b'`; `116 -> 117` shards [`buildComplete116ShardInputs -> buildComplete117ShardInputs`]; `19 -> 20` split files; keep `kernel 60`, `interchange 50`, `leather 47`, `horology 65`, `assembly 64`, `L633` `112` Ph. 2A modules, `L976` `129` mutated files, `shardStats` tests, and `10` `LINT_GROUPS` unchanged!)*
  5. `docs/handoffs/sessions/2026-12-15-wave-31-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/assembly/**`, `packages/{kernel,interchange,leather,horology,assembly}/stryker.config.json`, `packages/kernel/src/**`, `packages/cam/{src/**,tests/**,vitest.stryker.config.ts}`, `scripts/run-lint.mjs` *(`Q-04` `10` groups HELD!)*, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 31 `Q-01` 6-package floor vector **`60 / 50 / 47 / 65 / 64 / 49`** (`@sjcad/cam 47% -> 49%` `+2 pp`) with a verified CLI exit-1 negative control (`48% < 49.00%`), proactively split `cam-millturn-cy` at `@generateAxialBoltCircleOp` (`19 -> 20` split files, `116 -> 117` shards while preserving `112` Ph. 2A modules & `129` mutated files until Track C), verify `Q-04` `10`-group hold (`< 10.60 s` watch / `< 10.80 s` target, `0` warnings), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep strictly **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchet (`@sjcad/cam 47% -> 49%`):**
   - Update `packages/cam/stryker.config.json:46` (`"break": 47` -> `"break": 49`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L545` (`cam: 49`), locking exact vector `kernel: 60`, `interchange: 50`, `leather: 47`, `horology: 65`, `assembly: 64`, `cam: 49`.
     - Update the `@sjcad/cam` negative CLI control (`L1481`, `L1490-1491`, `L1507`) to feed `48` Killed / `52` Survived (`48.00% < 49.00%`) in `src/turning/turning-2axis.ts`, asserting `lowCamCli.status === 1` and `stderr` containing `'thresholds.break 49.00%'`.
2. **Proactive `cam-millturn-cy` Symbolic Split (`19 -> 20` Split Files, `116 -> 117` Shards):**
   - In `.github/workflows/mutation.yml:586-590`, replace `cam-millturn-cy` with:
     - `shard: cam-millturn-cy-a`, `pkg: cam`, `workspace: '@sjcad/cam'`, `multi_shard: true`, `mutate: 'src/turning/millturn-schema.ts,src/turning/millturn-cy.ts:1-@generateAxialBoltCircleOp'`
     - `shard: cam-millturn-cy-b`, `pkg: cam`, `workspace: '@sjcad/cam'`, `multi_shard: true`, `mutate: 'src/turning/millturn-cy.ts:@generateAxialBoltCircleOp-999999'`
   - Update `.github/workflows/mutation.yml:1,12,741` (`116 -> 117`) and `scripts/run-mutation-summary.mjs:171` (`'cam-millturn-cy'` -> `'cam-millturn-cy-a'`, `'cam-millturn-cy-b'`).
   - Update `packages/kernel/tests/w11-group-q-tools.test.ts` (`L536-537, 755, 763, 774, 781, 977, 989, 1013, 1820, 1823, 1826, 1882-1885`) for `117` shards, `20` split files, and explicit `@generateAxialBoltCircleOp` contiguous range resolution (`1-320` + `321-999999`), keeping `L633` `112` Ph. 2A modules and `L976` `129` mutated files unchanged!
3. **`Q-04` `10`-Group Hold, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Do NOT edit `scripts/run-lint.mjs` (`10` groups held, `<= 10` desktop / `=== 4` CI). Run `/usr/bin/time -v npm run lint` (cold + warm) proving warm `< 10.60 s` watch / `< 10.80 s` target (`0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 87%` headless / `>= 93%` Tier-A).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/assembly` (`64%` floor held; Track B & Track C own Option B assembly spring code and `117 -> 119` shard wiring).
- Do not edit `scripts/run-lint.mjs`, application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/2026-12-15-wave-31-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (10 groups held < 10.60 s watch / < 10.80 s)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 5 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H27-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet & `cam-millturn-cy` Split Pass:** `packages/cam/stryker.config.json:46` is `"break": 49`, `cam-millturn-cy` is cleanly split into `cam-millturn-cy-a` / `cam-millturn-cy-b` at `@generateAxialBoltCircleOp` (`1-320` / `321-999999`), and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 47 / 65 / 64 / 49`, proving `@sjcad/cam 48% < 49.00%` exits non-zero (`status === 1`), `117` shards, `20` split files, `112` Ph. 2A modules, and `129` mutated files.
2. **`Q-04` Hold & Zero-Regression Pass:** `scripts/run-lint.mjs` is `100%` untouched (`10` groups held, `< 10.60 s` watch / `< 10.80 s` target, `0` warnings), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0` (`0` `.corpus-cache/` tracked), and `P-18` is strictly `+0 B` vs Stage 0A (`<= 484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `5` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H27-T2` CERTIFIED PASS are recorded.
