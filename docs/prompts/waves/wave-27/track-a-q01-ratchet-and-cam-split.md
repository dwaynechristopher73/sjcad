# Wave 27 Phase 27A — Track A (`W27-Q01-RATCHET-AND-CAM-SPLIT`, `feat/wave-27-track-a`) — `Q-01` Upward Floor Ratchets (`@sjcad/leather 42% -> 44%`, `@sjcad/horology 58% -> 59%`, Locking `60/50/44/59/61/47`), Proactive `cam-probing-pickup` Contiguous Blank-Line `@anchor` Split (`107 -> 108` Shards / `18 -> 19` Split Files / `0` Source Edits), `Q-04` `10`-Group Hold & `+0 B` Corpus Zero-Regression Guard

## Context

- **Role:** `@continental-builder` (Phase 27A Track A — runs **in parallel** with Track B off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 039](../../../decisions/039-wave-27-v1-16-architecture.md) §2 · [R30](../../../research/R30-wave-27-v1-16-scope.md) §2.3, §4.3 · [A23](../../../analysis/A23-wave-27-p18-headroom-and-v1-16-metrology.md) §2–§3 & Brief `H23-T2` · [WAVE-27-MANIFEST.md](./WAVE-27-MANIFEST.md).
- **Empirical Grounding (CI Run [`48956520106`](https://github.com/dwaynechristopher73/sjcad/actions/runs/48956520106) & `v1.15.0` `Q-04`):**
  - `@sjcad/leather` surged `+2.88 pp` to **`46.7687%`** (`killed = 7,518`, `TO = 276` [`1.6562%`], `scored = 16,665`, `killed`-only **`45.1125%`**). Ratcheting **`42% -> 44%` (`+2 pp`)** yields `+2.77 pp` (`+461.40` muts), **`M/TO = 1.67×`**, and `+1.1125 pp` (`+185.40` kills) `killed`-only immunity with `+0` Wave 27 leather shards (`45%` deferred to Wave 28 after 2nd zero-drift CI run).
  - `@sjcad/horology` held exact **`61.1522%`** across `2` consecutive zero-drift live CI runs (`48816608645` & `48956520106`; `killed = 1,567`, `TO = 4` [`0.1557%`], `scored = 2,569`, `killed`-only **`60.9965%`**). Ratcheting **`58% -> 59%` (`+1 pp`)** yields `+2.15 pp` (`+55.29` muts), **`M/TO = 13.82×`**, and `+1.9965 pp` (`+51.29` kills) `killed`-only immunity with `+0` Wave 27 horology shards.
  - `@sjcad/assembly` (`62.53%`) **HOLDS at `61%`** ahead of Track B/C expanding `4 -> 6` shards.
  - `cam-probing-pickup` (`packages/cam/src/workholding/probing-and-pickup.ts`, `601 L`) rose monotonically across 3 zero-code-change CI runs (`23.60 -> 30.20 -> 32.52 min`, just `29 s` under `33.0 min` watch vs `38.0 min` cap). Splitting at blank-line `@emitBridgeportEdgeFinderDroSheet` (`L310` blank / `L311` JSDoc / `L312` export -> `1-310` `51.7%` + `311-999999` `48.3%`) cuts wall time to `~15–18 min` with **`0` source edits**.
  - `Q-04` ESLint ran **`9.80 s` bench / `9.90 s` warm (`< 10.80 s`, Max RSS `1.281 GiB`)** across `597` files / `10` groups -> **HOLD `10` GROUPS (`0` edits to `scripts/run-lint.mjs`)**!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w27-track-a` on `feat/wave-27-track-a` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 6 files ONLY):**
  1. `packages/leather/stryker.config.json` *(`L57`: `"break": 42` -> `"break": 44` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  2. `packages/horology/stryker.config.json` *(`L29`: `"break": 58` -> `"break": 59` ONLY; leave `mutate`, `timeoutMS`, `high`, `low` untouched)*
  3. `.github/workflows/mutation.yml` *(`L1, L12, L571-575, L684`: replace `cam-probing-pickup` with `cam-probing-pickup-a` [`src/workholding/probing-and-pickup.ts:1-@emitBridgeportEdgeFinderDroSheet`] & `cam-probing-pickup-b` [`src/workholding/probing-and-pickup.ts:@emitBridgeportEdgeFinderDroSheet-999999`], updating header/summary counts `107 -> 108`)*
  4. `scripts/run-mutation-summary.mjs` *(`L168`: replace `'cam-probing-pickup'` with `'cam-probing-pickup-a'`, `'cam-probing-pickup-b'`)*
  5. `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L519-520, L525-526` `leather: 42 -> 44`, `horology: 58 -> 59`; `L731, L733, L744, L751` `cam-probing-pickup-a`/`-b`, `107 -> 108` shards; `L931, L943, L967` `splitFileCount` `18 -> 19` + contiguous `@emitBridgeportEdgeFinderDroSheet` resolution assertion; `L1489-1506` Horology negative CLI control `58/42` vs `thresholds.break 59.00%`; `L1516-1533` Leather negative CLI control `43/57` vs `thresholds.break 44.00%`; `L1539-1604` `107 -> 108` shard helper; hold `kernel 60`, `interchange 50`, `assembly 61`, `cam 47`, `L616` `104` Ph. 2A modules, `L930` `121` total mutated files, and `L337` `10` `LINT_GROUPS` unchanged!)*
  6. `docs/handoffs/sessions/<YYYY-MM-DD>-wave-27-track-a.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/assembly/**`, `packages/cam/src/workholding/probing-and-pickup.ts` *(`0` source edits!)*, `packages/{kernel,interchange,assembly,cam}/stryker.config.json`, `packages/kernel/src/**`, `packages/leather/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/horology/{src/**,tests/**,vitest.stryker.config.ts}`, `scripts/run-lint.mjs` *(`Q-04` `10` groups HELD!)*, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

## Goal

Based on the context above, lock the binding Wave 27 `Q-01` 6-package floor vector **`60 / 50 / 44 / 59 / 61 / 47`** with CLI negative-control proofs for both `@sjcad/leather` and `@sjcad/horology`, execute the zero-source-edit proactive `cam-probing-pickup` blank-line `@anchor` split (`107 -> 108` shards, `18 -> 19` split files, `121` pure modules unchanged), verify `Q-04` `10`-group hold (`< 10.80 s` warm, `0` warnings), verify `Q-02` coverage and read-only desktop cached corpora zero-regression (`X-03`, `F-02`, `X-05`, `P-13 = 0`), and keep **`+0 B` `P-18`** vs Stage 0A.

## Technical Specification

1. **`Q-01` Upward Floor Ratchets (`@sjcad/leather 42% -> 44%` & `@sjcad/horology 58% -> 59%`):**
   - Update `packages/leather/stryker.config.json:57` (`"break": 42` -> `"break": 44`) and `packages/horology/stryker.config.json:29` (`"break": 58` -> `"break": 59`).
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L525` (`leather: 44`) and `L526` (`horology: 59`), verifying exact vector `kernel: 60`, `interchange: 50`, `leather: 44`, `horology: 59`, `assembly: 61`, `cam: 47`.
     - Update the `@sjcad/horology` negative CLI control (`L1489-1506`) to feed `58` Killed / `42` Survived (`58.00% < 59.00%`) in `src/involute-gear.ts`, asserting `lowHorologyCli.status === 1` and `stderr` containing `'thresholds.break 59.00%'`.
     - Update the `@sjcad/leather` negative CLI control (`L1516-1533`) to feed `43` Killed / `57` Survived (`43.00% < 44.00%`) in `src/stitch-line.ts`, asserting `lowLeatherCli.status === 1` and `stderr` containing `'thresholds.break 44.00%'`.
2. **Proactive `cam-probing-pickup` Blank-Line `@anchor` Split (`107 -> 108` Shards, `18 -> 19` Split Files, `0` Source Edits):**
   - In `.github/workflows/mutation.yml` (`L571-575`), replace the single `cam-probing-pickup` shard with:
     - `shard: cam-probing-pickup-a`, `mutate: 'src/workholding/probing-and-pickup.ts:1-@emitBridgeportEdgeFinderDroSheet'`
     - `shard: cam-probing-pickup-b`, `mutate: 'src/workholding/probing-and-pickup.ts:@emitBridgeportEdgeFinderDroSheet-999999'`
     and update the header/dispatch/merge counts (`L1, L12, L684`) from `107 -> 108`.
   - In `scripts/run-mutation-summary.mjs` (`L168`), replace `'cam-probing-pickup'` with `'cam-probing-pickup-a'` and `'cam-probing-pickup-b'`.
   - In `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `L519-520`, `L731`, `L733`, `L744`, `L751`, `L1539`, and `L1542-1604` to `108` shards (`cam-probing-pickup-a`/`-b`), keeping `L616` (`totalPureModules === 104`) and `L930` (`totalMutatedFiles === 121`) unchanged (owned by Track C for `104 -> 106` & `121 -> 123`!).
     - Update `L931` (`splitFileCount` `18 -> 19`), `L943` / `L967` descriptions, and add an explicit `resolveRangesMod.resolveShardMutatePatterns(camDir, [...])` assertion proving `src/workholding/probing-and-pickup.ts:1-@emitBridgeportEdgeFinderDroSheet` resolves contiguously to `1-310` and `@emitBridgeportEdgeFinderDroSheet-999999` resolves to `311-999999` with `0` overlap and `0` gap.
3. **`Q-04` `10`-Group Hold, `Q-02` & Read-Only Cached Desktop Corpora Zero-Regression Guard:**
   - Do NOT edit `scripts/run-lint.mjs` (`10` groups held, `<= 10` desktop / `=== 4` CI). Run `/usr/bin/time -v npm run lint` (cold + warm) proving warm `< 10.80 s` (`0` warnings).
   - Run `npm run test:coverage` verifying `Q-02` floors remain green (`>= 87%` headless / `>= 93%` Tier-A).
   - Run read-only cached desktop corpora replay (never commit `.corpus-cache/`!) verifying `X-03 = 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, and `P-13 = 0`.

## Non-Goals

- Do not touch `@sjcad/assembly` (`61%` floor held; Track B & Track C own Option B machinery code and `108 -> 110` shard wiring).
- Do not edit `packages/cam/src/workholding/probing-and-pickup.ts` or `scripts/run-lint.mjs`.
- Do not modify application code, bundle packing, or `.corpus-cache/`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full command outputs in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-27-track-a.md`:

```bash
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint  # cold + warm, log wall time & Max RSS (10 groups held < 10.80 s)
npm run test:coverage
node packages/kernel/scripts/replay-corpora.mjs  # read-only cached corpora check (do not track .corpus-cache/)
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,500 B), 4,633,543 B WASM
git status -sb                      # confirm 0 .corpus-cache/ tracked & strictly 6 allowlisted files changed
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H23-T2`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`Q-01` Ratchet Pass:** `packages/leather/stryker.config.json:57` is `"break": 44`, `packages/horology/stryker.config.json:29` is `"break": 59`, and `w11-group-q-tools.test.ts` passes locking `60 / 50 / 44 / 59 / 61 / 47` and proving BOTH `@sjcad/leather 43% < 44.00%` AND `@sjcad/horology 58% < 59.00%` exit non-zero (`status === 1`).
2. **Proactive Split & Zero-Regression Pass:** `cam-probing-pickup` splits cleanly via `@emitBridgeportEdgeFinderDroSheet` into `1-310` & `311-999999` (`108` shards, `19` split files, `104` Ph. 2A / `121` mutated files unchanged, `0` edits to `probing-and-pickup.ts`), `Q-04` holds `10` groups (`< 10.80 s` warm, `0` edits to `scripts/run-lint.mjs`), `npm run verify` & `Q-02` pass, cached corpora replay matches `X-03 5/5` / `F-02 >= 98.09%` / `X-05 = 982/1,000` / `P-13 = 0`, and `P-18` is strictly `+0 B` vs Stage 0A (`4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `6` allowlisted files (`Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H23-T2` CERTIFIED PASS are recorded.
