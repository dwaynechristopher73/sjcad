# Wave 19 Phase 19A — Track A (`W19-Q01-MARGIN-AND-RATCHETS`, `feat/wave-19-track-a`) — `Q-01` `91 -> 92` Shard Margin Hardening (`@buildTnrFinishContour`) & Variance-Safe Upward `ADR 013` Floor Ratchets

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened floors or tolerances)*
- `docs/decisions/031-wave-19-v1-8-architecture.md` *(§1 `P-18 <= 484,800 B` `+0 B` runtime cap; §2 reconciled `@buildTnrFinishContour` `51/49` split of `cam-turning-core` & canonical `60/46/40/33/61/35` floor ratchet table holding `@sjcad/leather` at `40%`)*
- `docs/research/R22-wave-19-v1-8-scope.md` *(§4.2 exact `@buildTnrFinishContour` `L490–493` boundary proof & 8-release variance table)*
- `docs/analysis/A15-wave-19-p18-and-v1-8-metrology.md` *(§1.4 mutant-weighted safety margins; §3 Brief `H15-T1`, `H15-T3` — note `H15-T3` verifies `delta === 0` at the locked `ADR 031` anchor `@buildTnrFinishContour`)*
- `docs/prompts/waves/wave-19/WAVE-19-MANIFEST.md` *(Phase 19A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside an isolated worktree `/tmp/sjcad-w19-track-a` branched off post-plan `origin/main` (dedicated Stage 0 is skipped per `ADR 031` §1). Runs concurrently with Tracks B and C (`A ∩ B = A ∩ C = B ∩ C = ∅`, 100% independent CI).
- **Branch:** `feat/wave-19-track-a` (`workspace: "share"`).
- **Context Budget:** Target `40–52%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `.github/workflows/mutation.yml` *(`91 -> 92` shards + `L1`/`L12`/`L604` `Merge 92 Shards` sync)*
  - `scripts/run-mutation-summary.mjs` *(`91 -> 92` canonical shard registry matching `mutation.yml` 1:1)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`92` shards, `18` split files, `104` pure modules / `87` Phase 2A unchanged, `L518-525` locked floors `60/46/40/33/61/35`, `@buildTnrFinishContour` anchor test, CLI negative-control checks for `cam = 34%` & `interchange = 45%`)*
  - `packages/interchange/stryker.config.json` *(`thresholds.break: 45 -> 46` ONLY — do not edit `mutate`!)*
  - `packages/cam/stryker.config.json` *(`thresholds.break: 28 -> 35` ONLY — do not edit `mutate`!)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-a.md` *(`[NEW]`)*
- **Strictly Forbidden:** `packages/{kernel,leather,horology,assembly}/stryker.config.json` *(HOLD `60/40/33/61`!)*, `packages/kernel/tests/bench-perf.ts` *(owned by Track B!)*, `packages/kernel/{src/**,scripts/**,vitest.stryker*.config.ts}`, `packages/kernel/tests/{bench-fusion-remediation,step-healing,bench-registry}.test.ts`, `packages/interchange/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/cam/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/app/**`, `scripts/{check-bundle-size,run-lint}.mjs`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 031` §1–§2, `R22` §4.2, `A15` §1.4/§3, and disjoint allowlist above, split SJ Cad's sole `> 38 min` 2-vCPU CI `Q-01` shard (`cam-turning-core`, `50.15 min`) cleanly `1 -> 2` at the locked `ADR 031` anchor **`@buildTnrFinishContour`** (`packages/cam/src/turning/turning-2axis.ts:490–493`, `51.0% / 49.0%` balance, `91 -> 92` shards across `18` split files and `104` pure modules), apply strictly the **2 variance-safe upward `ADR 013` floor ratchets** (`@sjcad/cam 28% -> 35%`, `@sjcad/interchange 45% -> 46%`) while **holding `kernel` (`60%`), `leather` (`40%`), `horology` (`33%`), and `assembly` (`61%`) untouched**, hold **`P-18 <= 484,800 B` (`+0 B` runtime, `+0 B` WASM)**, and pass **`H15-T1` & `H15-T3`**.

## Technical Specification

1. **Split `cam-turning-core` `1 -> 2` in `.github/workflows/mutation.yml` & `scripts/run-mutation-summary.mjs` (`91 -> 92` Shards):**
   - Replace `cam-turning-core` (`src/turning/turning-schema.ts,src/turning/turning-2axis.ts`) with two `@buildTnrFinishContour`-anchored shards (`17 -> 18` split files):
     - **`cam-turning-core-a`**: `mutate: 'src/turning/turning-schema.ts,src/turning/turning-2axis.ts:1-@buildTnrFinishContour'`
     - **`cam-turning-core-b`**: `mutate: 'src/turning/turning-2axis.ts:@buildTnrFinishContour-999999'`
   - Update `.github/workflows/mutation.yml` workflow title (`92-Shard Phase 1 + 2A`), `inputs.shard` description (`all 92 parallel shards`), and summarize job name (`Merge 92 Shards & Enforce Package Thresholds`). Keep `--concurrency 2`, `timeout-minutes: 90`, `--require-all-packages --require-all-shards`, and all `vitest_config` fields intact.
   - Sync `MUTATION_PACKAGES` (`cam.shards`: `17 -> 18`, total `91 -> 92`) in `scripts/run-mutation-summary.mjs` 1:1 with `mutation.yml`.

2. **Apply Strictly `2` Variance-Safe Upward `ADR 013` Floor Ratchets (`4` Packages Held Untouched):**
   - Edit ONLY `thresholds.break` in the 2 authorized `stryker.config.json` files (leave `mutate`, `timeoutMS: 5000`, `timeoutFactor: 2.0`, `high`, and `low` 100% untouched!):
     - `packages/interchange/stryker.config.json`: `45 -> 46` (`+1 pp`, `+208` mutant buffer)
     - `packages/cam/stryker.config.json`: `28 -> 35` (`+7 pp`, `+354` mutant buffer)
   - Leave `packages/kernel/stryker.config.json` (`60`), **`packages/leather/stryker.config.json` (`40` — DO NOT bump to `41` due to `72`-mutant CI swing!)**, `packages/horology/stryker.config.json` (`33`), and `packages/assembly/stryker.config.json` (`61`) **100% untouched**.

3. **Update Partition Validator & Negative Controls (`packages/kernel/tests/w11-group-q-tools.test.ts`):**
   - Update `lockedFloors` (`L518-525`) to `{ kernel: 60, interchange: 46, leather: 40, horology: 33, assembly: 61, cam: 35 }`.
   - Update `expectedShards` (`L620-712`), `totalConfiguredShards` (`L724`), `parsedShards` (`L731`, `L1375`), and `buildComplete91ShardInputs` -> `buildComplete92ShardInputs` (`L1381`) to **`92`** (`cam` `18` shards), and update `expect(splitFileCount).toBe(18)` (`L887`; `totalMutatedFiles` remains `104`, Phase 2A `totalPureModules` remains `87`).
   - Add an explicit `@buildTnrFinishContour` resolution assertion for `packages/cam/src/turning/turning-2axis.ts` inside the split-file resolution test (`L899+`, updating title to `18 split files`).
   - Add CLI negative-control assertions proving `@sjcad/cam` at `34%` (`< 35%`) and `@sjcad/interchange` at `45%` (`< 46%`) fail `scripts/run-mutation-summary.mjs` with exit code `1`.

4. **Mandatory Local Mutant-Count Parity & Split-Shard Stryker Proof:**
   - Run `scripts/resolve-mutation-ranges.mjs` and `@stryker-mutator/instrumenter` on `cam-turning-core-a` + `cam-turning-core-b` proving `sum(splitMutants) === fullFileMutants` (`delta === 0` at `@buildTnrFinishContour`) with `0` overlapping mutant keys; run local Stryker on both new shards confirming `0` `RuntimeError`s and `>= 65%` kill rate.

## Non-Goals
- Do not edit `packages/kernel/tests/bench-perf.ts` (Track B owns `S-05`/`S-06` `(5, 21)`!).
- Do not add `D-02` Phase 2 modules or `interchange-2d-drawing-gdt` shard (Phase 19B Track D wires `92 -> 93` shards / `104 -> 106` pure modules after Track C merges).
- Do not modify `packages/{kernel,leather,horology,assembly}/stryker.config.json`, `packages/app/**`, `wasm/**`, or Coordinator-Only docs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
npm run verify
node scripts/check-bundle-size.mjs
git diff --name-only origin/main..HEAD
```
*(Plus `@stryker-mutator/instrumenter` `delta === 0` proof on `turning-2axis.ts` at `@buildTnrFinishContour` and local Stryker execution on `cam-turning-core-a` & `cam-turning-core-b` verifying `0` `RuntimeError`s.)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-a.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H15` `H15-T1`, `H15-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts` (`92` shards, `18` split files, `104` pure modules, `60/46/40/33/61/35` locked floors, `Merge 92 Shards` assertions) and `npm run verify` pass; `node scripts/check-bundle-size.mjs` reports **`<= 484,800 B`** (`+0 B` runtime, `3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,750 B`); local mutant-count parity confirms `delta === 0` on `turning-2axis.ts` at `@buildTnrFinishContour` and `0` `RuntimeError`s on both split shards; certified by **both `@jay` and `@hamilton` (`H15-T1`, `H15-T3`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` stays strictly inside Track A's allowlist (`A ∩ B = A ∩ C = ∅`), `packages/{kernel,leather,horology,assembly}/stryker.config.json` have zero diffs (holding `leather` at `40%`), `packages/{interchange,cam}/stryker.config.json::mutate` have zero diffs, `0` floors were lowered, and `packages/kernel/tests/bench-perf.ts`, `packages/app/**`, and `wasm/**` have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` proves (a) `turning-2axis.ts:@buildTnrFinishContour` resolves contiguously with `0` gap/overlap and `999999` EOF sentinel, (b) `camScore = 34%` (`< 35%`) and `interchangeScore = 45%` (`< 46%`) fail `run-mutation-summary.mjs` with exit code `1`, and (c) mismatched workflow shard header/job titles fail immediately.
