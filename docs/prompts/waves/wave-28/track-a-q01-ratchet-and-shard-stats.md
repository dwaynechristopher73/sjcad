# Wave 28 Phase 28A — Track A (`W28-Q01-RATCHET-AND-SHARD-STATS`, `feat/wave-28-track-a`) — `Q-01` Upward Floor Ratchets (`@sjcad/assembly 61% -> 64%`, `@sjcad/leather 44% -> 45%`, Locking `60/50/45/59/64/47`), `shardStats` POSIX Wall-Time Telemetry Fix (`110` Shards / `19` Split Files Unchanged), `Q-04` `10`-Group Hold & `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 28A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 040](../../../decisions/040-wave-28-v1-17-architecture.md) §2 · [R31](../../../research/R31-wave-28-v1-17-scope.md) §2.3, §4.3 · [A24](../../../analysis/A24-wave-28-p18-headroom-and-v1-17-metrology.md) §3–§4 & Brief `H24-T2` · [WAVE-28-MANIFEST.md](./WAVE-28-MANIFEST.md).
- **Empirical Grounding (CI Run [`49133055285`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49133055285) & `v1.16.0` `Q-04`):**
  - `@sjcad/assembly` surged `+4.66 pp` to **`67.1901%`** (`6` shards, `killed = 3,847`, `TO = 132` [`2.2290%`], `scored = 5,922`, `killed`-only **`64.9612%`**). Ratcheting **`61% -> 64%` (`+3 pp`)** locks `64.4%` of Wave 27's surge at **`M/TO = 1.43×`** and **`+0.9612 pp` (`+56.92` kills) `killed`-only immunity** with `+0` Wave 28 assembly shards (`65%` is hard-vetoed at `0.98×` & `-0.0388 pp` `killed`-only!).
  - `@sjcad/leather` held exact **`46.7687%`** on its **2nd consecutive zero-drift live CI run** (`48956520106` & `49133055285`; `0`-mutant drift across `16,665` scored, `killed = 7,518`, `TO = 276` [`1.6562%`], `killed`-only **`45.1125%`**). Ratcheting **`44% -> 45%` (`+1 pp`)** achieves **`M/TO = 1.07×`** and **`+0.1125 pp` (`+18.75` kills) `killed`-only immunity** cleanly BEFORE Wave 29 Option A adds leather shards (`46%` is hard-vetoed at `0.46×`!).
  - `@sjcad/horology` (`61.1522%`) **HOLDS at `59%`** ahead of Track B/C expanding `4 -> 6` shards (`110 -> 112`).
  - **Zero Urgent Shard Splits + `shardStats` Telemetry Fix:** Fleet max dropped to **`26.20 min <= 38.0 min`** (`11.80 min` margin!), so `110` shards & `19` split files stay unchanged in Track A. However, committed CI summaries report `"durationSeconds": 0` because `mutation.yml` never records per-shard wall time and `run-mutation-summary.mjs` never ingests per-shard timing metadata or emits `shardStats`. Track A permanently fixes this blind spot (`+0 B` `P-18`).
  - `Q-04` ESLint ran **`10.06 s` bench / `9.87 s` warm (`< 10.80 s`, Max RSS `1.292 GiB`)** across `607` linted files / `10` groups (`domain-horology-asm` has `72` linted files, growing `72 -> 78`, still `< domain-interchange 92` & `domain-leather 80`) -> **HOLD `10` GROUPS (`0` edits to `scripts/run-lint.mjs`)**!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w28-track-a` on `feat/wave-28-track-a` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 6 files ONLY):**
  1. `packages/assembly/stryker.config.json` *(`L30`: `"break": 61` -> `"break": 64` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `packages/leather/stryker.config.json` *(`L57`: `"break": 44` -> `"break": 45` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  3. `.github/workflows/mutation.yml` *(`L632-696`: capture POSIX `START_TS`/`END_TS`, write sibling `packages/${{ matrix.pkg }}/reports/mutation/shard-meta.json`, and upload both `mutation.json` & `shard-meta.json` under existing `mutation-report-${{ matrix.shard }}` artifact; keep `110` shards & matrix unchanged in Track A!)*
  4. `scripts/run-mutation-summary.mjs` *(`L471-600, L745-773, L781-812`: ingest sibling `shard-meta.json` backward-compatibly when present, populate non-zero summed `durationSeconds`, emit deterministic key-sorted `packages[pkg].shardStats[shardId]`, and include slowest-shard timing in `renderMutationSummaryMarkdown`; keep `110` shards unchanged in Track A!)*
  5. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L525` `leather: 44 -> 45`, `L527` `assembly: 61 -> 64`; `L1520-1545` update Leather negative CLI control `44/56` vs `thresholds.break 45.00%` AND add Assembly negative CLI control `63/37` vs `thresholds.break 64.00%`; add unit & CLI tests proving `shard-meta.json` ingestion, non-zero `durationSeconds`, exact key-sorted `shardStats` totals/scores, and backward compatibility when `shard-meta.json` is absent; hold `kernel 60`, `interchange 50`, `horology 59`, `cam 47`, `110` shards, `L616` `106` Ph. 2A modules, `L933` `123` mutated files, `L934` `19` split files, and `10` `LINT_GROUPS` unchanged!)*
  6. `docs/handoffs/sessions/2026-12-13-wave-28-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/horology/**`, `packages/{kernel,interchange,horology,cam}/stryker.config.json`, `packages/kernel/src/**`, `packages/assembly/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/leather/{src/**,tests/**,vitest.stryker.config.ts}`, `scripts/run-lint.mjs` *(`Q-04` `10` groups HELD!)*, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 28 `Q-01` 6-package floor vector **`60 / 50 / 45 / 59 / 64 / 47`** with CLI exit-1 negative controls for both `@sjcad/assembly` and `@sjcad/leather`, implement the non-invasive `shard-meta.json` POSIX wall-time capture and `shardStats` aggregation in `mutation.yml` + `run-mutation-summary.mjs` (keeping `110` shards / `19` split files unchanged until Track C), verify `Q-04` `10`-group hold (`< 10.80 s` warm, `0` warnings), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchets (`@sjcad/assembly 61% -> 64%` & `@sjcad/leather 44% -> 45%`):**
   - Update `packages/assembly/stryker.config.json:30` (`"break": 61` -> `"break": 64`) and `packages/leather/stryker.config.json:57` (`"break": 44` -> `"break": 45`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L525` (`leather: 45`) and `L527` (`assembly: 64`), locking exact vector `kernel: 60`, `interchange: 50`, `leather: 45`, `horology: 59`, `assembly: 64`, `cam: 47`.
     - Update the `@sjcad/leather` negative CLI control (`L1520-1545`) to feed `44` Killed / `56` Survived (`44.00% < 45.00%`) in `src/stitch-line.ts`, asserting `lowLeatherCli.status === 1` and `stderr` containing `'thresholds.break 45.00%'`.
     - Add an `@sjcad/assembly` negative CLI control right alongside it feeding `63` Killed / `37` Survived (`63.00% < 64.00%`) in `src/se3.ts` (`mutation-report-assembly-schema-se3`), asserting `lowAssemblyCli.status === 1` and `stderr` containing `'thresholds.break 64.00%'`.
2. **`shardStats` POSIX Wall-Time Timer Fix (`+0 B` `P-18`, `110` Shards / `19` Split Files Unchanged):**
   - In `.github/workflows/mutation.yml:632-696`:
     - Wrap the Stryker run in POSIX epoch seconds (`START_TS=$(date +%s)` ... `END_TS=$(date +%s)` -> `DURATION_SEC=$((END_TS - START_TS))`), writing sibling `packages/${{ matrix.pkg }}/reports/mutation/shard-meta.json` (`{ "shardId": "${{ matrix.shard }}", "durationSeconds": <int> }`) while keeping Stryker's raw `mutation.json` 100% untouched.
     - Update the `actions/upload-artifact@v4` step (`L689-696`) to upload both `packages/${{ matrix.pkg }}/reports/mutation/mutation.json` and `packages/${{ matrix.pkg }}/reports/mutation/shard-meta.json` under existing `mutation-report-${{ matrix.shard }}`.
   - In `scripts/run-mutation-summary.mjs:471-600, 745-773, 781-812`:
     - In `discoverReportInputs()` (`L745-759`), check for sibling `shard-meta.json` next to `mutation.json` and attach validated non-negative integer `durationSeconds` onto the input item (cleanly `undefined` when absent for full backward compatibility).
     - In `aggregatePackageShards()` (`L471-600`), track per-shard counters (`killed`, `timeout`, `survived`, `noCoverage`, `scored`, `mutationScore`, `durationSeconds`), sum non-zero `durationSeconds` onto each package summary, emit deterministic key-sorted **`packages[pkg].shardStats[shardId]`**, and surface `maxShardDurationSeconds` / `slowestShardId` in `renderMutationSummaryMarkdown()` (`L781-812`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Add unit & CLI tests proving `shard-meta.json` ingestion produces non-zero `durationSeconds` and exact sorted `shardStats` entries, AND proving backward compatibility (`durationSeconds: 0`, valid `shardStats` counts) when `shard-meta.json` is omitted.
3. **`Q-04` `10`-Group Hold, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Do NOT edit `scripts/run-lint.mjs` (`10` groups held, `<= 10` desktop / `=== 4` CI). Run `/usr/bin/time -v npm run lint` (cold + warm) proving warm `< 10.80 s` (`0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 87%` headless / `>= 93%` Tier-A).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/horology` (`59%` floor held; Track B & Track C own Option D horology code and `110 -> 112` shard wiring).
- Do not edit `scripts/run-lint.mjs`, application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/2026-12-13-wave-28-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (10 groups held < 10.80 s)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,500 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 6 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H24-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet Pass:** `packages/assembly/stryker.config.json:30` is `"break": 64`, `packages/leather/stryker.config.json:57` is `"break": 45`, and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 45 / 59 / 64 / 47` and proving BOTH `@sjcad/leather 44% < 45.00%` AND `@sjcad/assembly 63% < 64.00%` exit non-zero (`status === 1`).
2. **`shardStats` Timer & Zero-Regression Pass:** `mutation.yml:632-696` records POSIX `START_TS`/`END_TS` into `shard-meta.json` uploaded alongside `mutation.json`, `run-mutation-summary.mjs` ingests `shard-meta.json` (backward-compatibly) populating non-zero `durationSeconds` & sorted `shardStats` (verified by unit & CLI tests; `110` shards / `106` Ph. 2A / `123` mutated / `19` split files unchanged), `Q-04` holds `10` groups (`< 10.80 s` warm, `0` edits to `scripts/run-lint.mjs`), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0`, and `P-18` is strictly `+0 B` vs Stage 0A (`4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `6` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H24-T2` CERTIFIED PASS are recorded.
