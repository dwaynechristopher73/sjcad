# Wave 15 Phase 15A — Track A (`W15-Q01-CI-OPTIMIZATION`, `feat/wave-15-track-a`) — Canonical `40`-Shard `Q-01` 2-vCPU CI Optimization (`--concurrency 2`, `timeoutMS: 5000`, `17` Kernel OCCT Tests Pruned, Mutant-Key Disjointness)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened floors or tolerances)*
- `docs/decisions/027-wave-15-v1-4-architecture.md` *(§3 Canonical `40`-Shard `Q-01` Reconciliation: `--concurrency 2`, `timeoutMS: 5000`, `timeoutFactor: 2.0`, `6/6` Vitest `testTimeout: 15000`, `17` pruned kernel OCCT tests, mutant-location-key disjointness, exact blank-line method split boundaries, `Q-04` kept at `5` groups)*
- `docs/research/R18-wave-15-v1-4-scope.md` *(§3.2.1 run `47073736023` forensic table; §3.2.2 `17` pruned non-target OCCT/benchmark tests, mutant-location-key formula, `babel-transformer.js:148` `locationIncluded` semantics)*
- `docs/analysis/A11-wave-15-p18-reclamation-and-v1-4-metrology.md` *(§2.1 `Q-04` keep `5` groups; §2.2 `--concurrency 2` & `timeoutMS: 5000` 2-vCPU CI economics; §4 Brief `H11-T1`, `H11-T2`)*
- `docs/prompts/waves/wave-15/WAVE-15-MANIFEST.md` *(Phase 15A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisite:** Mandatory Stage 0 (`chore/wave-15-seam-prep`) MUST be merged green onto `main` (`P-18 <= 480,000 B`) before branching `feat/wave-15-track-a`. Runs in parallel with Tracks B and C (100% independent CI).
- **Branch & Worktree:** `feat/wave-15-track-a` (branched off post-Stage-0 `main`, `workspace: "share"`).
- **Context Budget:** Target `45–58%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/{kernel,interchange,leather,horology,assembly,cam}/stryker.config.json` *(`timeoutMS: 5000`, `timeoutFactor: 2.0`, `kernel` `dryRunTimeoutMinutes: 15`; ZERO `thresholds.break` or `mutate` edits!)*
  - `packages/kernel/vitest.stryker.config.ts` *(exclude `17` verified non-target OCCT/benchmark tests; keep `testTimeout: 15000` & all `15` pure-TS + `14` `DocumentSession`/persistence/topology/parameter suites)*
  - `scripts/run-mutation-summary.mjs` *(`40` canonical shards in `MUTATION_PACKAGES` + canonical mutant-location-key disjointness)*
  - `.github/workflows/mutation.yml` *(`26 -> 40` canonical shards covering all `95` existing pure-TS modules + `--concurrency 2` on `stryker run`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts`
  - `packages/kernel/tests/mutation-hardening-w11.test.ts` *(optional: `< 5 ms` pure-TS unit tests ONLY if pruning the `17` OCCT tests drops `@sjcad/kernel` near `58.5%`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-track-a.md`
- **Strictly Forbidden:** `scripts/run-lint.mjs` (`Q-04` stays at `5` groups), `packages/kernel/{src/**,scripts/**}`, `packages/kernel/tests/{bench-*,sketch3d.test.ts}`, `packages/{interchange,leather,horology,assembly,cam}/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/app/**`, `docs/manual/**`, `docs/handson/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 027` §3, `R18` §3.2, `A11` §2.2/§4, and disjoint allowlist above, optimize SJ Cad's `Q-01` StrykerJS suite so all **`40` canonical shards** finish cleanly inside **`<= 45 min` / shard** on 2-vCPU `ubuntu-latest` runners with **`0` `RuntimeError`s**, **`0` omitted modules**, **`0` duplicate/overlapping mutants**, **`0` weakened `thresholds.break` floors**, **`+0 B` strict `P-18` JS delta**, and passing **`H11-T1` & `H11-T2`**.

## Technical Specification

1. **`6/6` `packages/*/stryker.config.json` Timeout Calibration (Zero Floor / `mutate` Edits):**
   - Update all `6` files (`kernel`, `interchange`, `leather`, `horology`, `assembly`, `cam`):
     - `"timeoutMS": 15000` -> **`"timeoutMS": 5000`**
     - `"timeoutFactor": 2.5` -> **`"timeoutFactor": 2.0`**
   - Add `"dryRunTimeoutMinutes": 15` to `packages/kernel/stryker.config.json` (matching `packages/cam/stryker.config.json`).
   - Keep every `thresholds.break` (`kernel 58`, `interchange 36`, `leather 36`, `horology 33`, `assembly 59`, `cam 25`) and every `mutate` array **100% untouched** (`95` existing pure-TS modules; Track D appends `sketch3d-schema.ts` in Phase 15B!).

2. **`packages/kernel/vitest.stryker.config.ts` Non-Target OCCT/Benchmark Test Pruning (`testTimeout: 15000` Preserved):**
   - Keep `testTimeout: 15000` intact and append the `17` verified non-target OCCT/benchmark files (`R18` §3.2.2) to `exclude`:
     `tests/bench-group-f-f01.test.ts`, `tests/perf-1b-cache-and-topology.test.ts`, `tests/m5-3-machinery.test.ts`, `tests/m3-4c-features.test.ts`, `tests/wave-6-seam-prep.test.ts`, `tests/wave-7-seam-prep.test.ts`, `tests/m3-4c-loft-sweep-f10.test.ts`, `tests/m4-1-continuity-and-analysis.test.ts`, `tests/m4-1-nurbs-surfacing.test.ts`, `tests/m5-3-sheet-metal.test.ts`, `tests/infra-wasm-1-custom-occt.test.ts`, `tests/step-healing.test.ts`, `tests/bench-fusion-remediation.test.ts`, `tests/box-kernel.test.ts`, `tests/m3-1-spike.test.ts`, `tests/wave-4-seam-prep.test.ts`, `tests/wave-5-seam-prep.test.ts`.
   - **Mandatory Retention & Floor Check:** Strictly retain all `15` pure-TS suites + all `14` `DocumentSession`/persistence/topology/parameter suites (`document-session.test.ts` MUST stay included!). Run a local desktop `@sjcad/kernel` Stryker verification spike before PR submission confirming `@sjcad/kernel >= 58.0%` (target `>= 58.5%`, `0` `RuntimeError`s); if any single pruned test uniquely covered `> 0.3 pp`, restore that fast test or add `< 5 ms` pure-TS unit tests in `packages/kernel/tests/mutation-hardening-w11.test.ts`.

3. **Canonical Mutant-Location-Key Disjointness (`scripts/run-mutation-summary.mjs`):**
   - Update `MUTATION_PACKAGES` to the exact canonical **`40` shards** locked in `ADR 027` §3.3 (`12` kernel, `7` interchange, `11` leather, `1` horology, `2` assembly, `7` cam).
   - Upgrade `aggregatePackageShards()` (`L181-245`): replace file-name-only `seenFiles` rejection with **canonical mutant-location-key disjointness**:
     - For every mutant in `fileData.mutants`, compute `key = loc ? "${fileName}:${loc.start.line}:${loc.start.column}-${loc.end.line}:${loc.end.column}:${mutatorName}:${replacement}" : "${fileName}#${mutant.id}"`.
     - Reject any duplicate `key` (collecting `duplicateMutants` and pushing a clear failure message into `failures`, causing `passedThreshold = false` & non-zero CLI exit!), while permitting disjoint same-file line-range shards (`document-session.ts`, `feature-schema.ts`, `nester.ts`, `milling-25d.ts`) to aggregate cleanly!
     - Keep `runtimeError > 0`, `valid === 0`, and `mutationScore < thresholdBreak` hard failures 100% intact.

4. **Canonical `40`-Shard `.github/workflows/mutation.yml` & `--concurrency 2`:**
   - Update workflow name (`40-Shard Phase 1 + 2A`), `inputs.shard` description, `summarize` job name (`Merge 40 Shards & Enforce Package Thresholds`), and `matrix.include` to the exact **`40` shards** locked in `ADR 027` §3.3 (covering all `95` existing pure-TS modules, with `999999` EOF sentinel on final line-range shards and `horology-pure` keeping `multi_shard: false, mutate: ''`).
   - Pass **`--concurrency 2`** when invoking `npm run test:mutation --workspace="$WORKSPACE_NAME"` (both multi-shard `stryker.shard.tmp.json --concurrency 2` and single-shard `-- --concurrency 2`).
   - **Mandatory Local Mutant-Count Parity Spike:** Verify locally via Stryker `--dryRunOnly` or shard vs unsplit runs on the `4` line-range-split files (`document-session.ts` at `1999`/`3043`/`4340`, `feature-schema.ts` at `1709`, `nester.ts` at `624`, `milling-25d.ts` at `1124`) that `sum(splitShard.totalMutants) === fullFile.totalMutants` with `0` dropped mutants and `0` duplicates!

5. **Programmatic Partition & Overlap Verification (`packages/kernel/tests/w11-group-q-tools.test.ts`):**
   - Update `expectedShards` and `totalConfiguredShards` to **`40`** (`totalPureModules` stays `80` Phase 2A / `totalMutatedFiles` stays `95` total before Phase 15B Track D appends `sketch3d-schema.ts` -> `96`).
   - Update hardcoded shard IDs at `L636`, `L642`, `L703`, `L709` (`'kernel-solver-core'` -> `'kernel-solver-dogleg'`, `'kernel-document'` -> `'kernel-document-a'`).
   - Upgrade the programmatic shard partition check (`L583-621`) to parse `file:start-end` patterns, proving:
     1. Every file in `packages/<pkg>/stryker.config.json::mutate` is covered with `0` missing files and `0` extra files;
     2. For every line-range-split file, the sorted `[start, end]` intervals form an exact contiguous partition `[1, L1]`, `[L1+1, L2]`, ..., `[Lk+1, 999999]` (`0` gaps, `0` overlaps, `Lk < fileLineCount`, and every internal split line `Li` is a blank line strictly outside multi-line block interiors);
     3. All `6/6` `stryker.config.json` declare `timeoutMS === 5000` and `timeoutFactor === 2`, all `6/6` `vitest.stryker.config.ts` declare `testTimeout >= 15000`, and `.github/workflows/mutation.yml` passes `--concurrency 2`;
     4. Unit tests for `summarizeMutationReports()` prove **disjoint** same-file line-range shards sum accurately (`passedThreshold === true`), while **overlapping/duplicate** mutant location keys on the same file **FAIL** (`passedThreshold === false`, non-zero CLI exit).

## Non-Goals
- Do not add `sketch3d-schema.ts` (Phase 15B Track D adds it after Track C merges).
- Do not modify `scripts/run-lint.mjs`, any `thresholds.break` floor, any `packages/*/src/**` runtime code, or Coordinator-Only docs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
*(Plus local Stryker parity verification on `@sjcad/kernel` and the `4` line-range-split files, recording exact mutant counts, scores, `0` `RuntimeError`s, and durations in your session report.)*
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-track-a.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H11` `H11-T1`, `H11-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts`, `npm run verify`, and `npm run test:coverage` pass; `node scripts/check-bundle-size.mjs` reports strictly **`+0 B` vs Stage 0 (`<= 480,000 B`)**, `3` `.js` assets, `4,620,162 B` WASM, and `dist/sw.js <= 2,750 B`; local Stryker checks confirm `0` `RuntimeError`s, `@sjcad/kernel >= 58.0%`, and exact `sum(splitMutants) === fullFileMutants` across all `4` split files; certified by **both `@jay` and `@hamilton` (`H11-T1`, `H11-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track A's allowlist (`A ∩ B = A ∩ C = ∅`), `0` `thresholds.break` floors were lowered, `scripts/run-lint.mjs` and `packages/*/src/**` have zero diffs, and `w11-group-q-tools.test.ts` proves all `40` shards cover `95/95` pure-TS modules with `0` gaps and `0` overlaps.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` unit tests prove `summarizeMutationReports()` (a) passes when two shards report disjoint line-range locations for `src/document/document-session.ts`, (b) fails with `passedThreshold === false` when two shards report an overlapping/duplicate mutant location key on the same file, and (c) still fails immediately on `RuntimeError > 0`.
