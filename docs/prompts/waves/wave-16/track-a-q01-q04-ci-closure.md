# Wave 16 Phase 16A — Track A (`W16-Q01-Q04-CI-CLOSURE`, `feat/wave-16-track-a`) — Canonical `61`-Shard `Q-01` 2-vCPU CI Closure (`21/21` `> 45 min` Shards Resolved), Pure-TS Kernel Config, Strict Completeness Guard & `Q-04` `6`-Group ESLint Split

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened floors or tolerances)*
- `docs/decisions/028-wave-16-v1-5-architecture.md` *(§3 Canonical `61`-Shard `Q-01` Matrix addressing ALL `21/21` `> 45 min` shards from run `47300322590`, `packages/kernel/vitest.stryker-pure.config.ts`, strict Layer A `--require-all-shards` + Layer B `stryker.config.json::mutate` file guard, `Q-04` `5 -> 6` group split)*
- `docs/research/R19-wave-16-v1-5-scope.md` *(§3.2.2 `@stryker-mutator/vitest-runner@10.1.1` `vitest.configFile` contract; §3.2.4 exact completeness guard semantics)*
- `docs/analysis/A12-wave-16-p18-headroom-and-v1-5-metrology.md` *(§3.1 `Q-04` `11.19 s` `5 -> 6` split; §3.2 complete live `47300322590` 21-shard telemetry; §3.3 2-layer completeness guard negative-control requirements; §4 Brief `H12-T1`, `H12-T2`)*
- `docs/prompts/waves/wave-16/WAVE-16-MANIFEST.md` *(Phase 16A Disjoint File Ownership Matrix: `A ∩ B = ∅`)*

### File Ownership Boundaries
- **Prerequisites:** Sequential Stage 0A (`chore/wave-16-seam-prep`) AND Stage 0B (`feat/wave-16-infra-wasm-2`) MUST both be merged green onto `main` before branching `feat/wave-16-track-a`. Runs in parallel with Track B (`A ∩ B = ∅`, 100% independent CI).
- **Branch & Worktree:** `feat/wave-16-track-a` (branched off post-Stage-0B `main`, `workspace: "share"`).
- **Context Budget:** Target `48–60%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/vitest.stryker-pure.config.ts` *(new — 15 fast pure-TS suites, `testTimeout: 15000`, `0` OCCT tests)*
  - `packages/kernel/tsconfig.test.json` *(append `"vitest.stryker-pure.config.ts"`)*
  - `.github/workflows/mutation.yml` *(`40 -> 61` canonical shards covering `96` existing modules via `@anchor` splits + `vitest_config` + `--require-all-shards`)*
  - `scripts/run-mutation-summary.mjs` *(`61` canonical shards + strict Layer A `--require-all-shards` & Layer B `stryker.config.json::mutate` file coverage guard)*
  - `scripts/run-lint.mjs` *(`5 -> 6` parallel groups splitting `kernel-src-and-scripts` & `kernel-tests` for `< 12 s` `Q-04`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`6` lint groups, `61` shards, `8` split files, `96` modules, negative-control completeness tests)*
  - `packages/kernel/tests/mutation-hardening-w11.test.ts` *(optional `< 5 ms` pure-TS tests ONLY if pure-TS config spike needs score buffer for `@sjcad/kernel >= 59.0%`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-track-a.md`
- **Strictly Forbidden:** `packages/kernel/src/**`, `packages/kernel/stryker.config.json`, `packages/kernel/vitest.stryker.config.ts`, `packages/kernel/tests/{direct-face-edit,mold-compensation,infra-wasm-2-direct-edit,bench-group-f,timeline-reorder}.test.ts`, `packages/{interchange,leather,horology,assembly,cam}/**`, `packages/app/**`, `docs/manual/**`, `docs/handson/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 028` §3, `R19` §3.2, `A12` §3/§4, and disjoint allowlist above, permanently close SJ Cad's 2-vCPU CI `Q-01` StrykerJS suite (`61` canonical shards addressing **`21/21` (`100%`)** of every shard `> 45.00 min` in run `47300322590`, `<= 45 min`/shard, `0` timeouts, `0` `RuntimeError`s, `0` weakened floors), close the silent incomplete-run bug in `scripts/run-mutation-summary.mjs` with a two-layer completeness guard + negative controls, split `Q-04` ESLint `5 -> 6` groups (`< 12.0 s`), keep **`P-18` strictly `+0 B`** vs Stage 0B (`<= 480,000 B`), and pass **`H12-T1` & `H12-T2`**.

## Technical Specification

1. **Canonical Pure-TS Kernel Vitest Config (`packages/kernel/vitest.stryker-pure.config.ts` & `tsconfig.test.json`):**
   - Create `packages/kernel/vitest.stryker-pure.config.ts` (`environment: 'node'`, `testTimeout: 15000`) with `include` restricted strictly to the `15` fast `< 1.5 s` pure-TS test suites (`tests/bench-group-s.test.ts`, `tests/bench-group-s-robustness.test.ts`, `tests/m4-1-sketch-spline-g2.test.ts`, `tests/mutation-hardening.test.ts`, `tests/mutation-hardening-w11.test.ts`, `tests/sketch-jacobian.test.ts`, `tests/sketch-m3-4a.test.ts`, `tests/sketch-profiles.test.ts`, `tests/sketch-solver.test.ts`, `tests/sparse-linear-algebra.test.ts`, `tests/parameters-evaluator.test.ts`, `tests/feature-registry.test.ts`, `tests/bench-browser-ingest.test.ts`, `tests/bench-registry.test.ts`, `tests/bench-regression.test.ts` — ZERO OCCT-WASM imports!).
   - Add `"vitest.stryker-pure.config.ts"` to `packages/kernel/tsconfig.test.json::include`.
   - **Mandatory Local Score-Protection Spike:** Run all `5` pure-TS kernel shards (`kernel-solver-dogleg-a`, `kernel-solver-dogleg-b`, `kernel-solver-la-sparse`, `kernel-constraints`, `kernel-profile-extract`) locally with `vitest.stryker-pure.config.ts` and confirm `0` `RuntimeError`s and combined `@sjcad/kernel >= 59.0% >= 58.0%`. If `kernel-profile-extract` drops `> 0.5 pp` without OCCT tests, switch solely `kernel-profile-extract` to `vitest.stryker.config.ts` (still `~35 min <= 45 min`), or add `< 5 ms` pure-TS tests in `mutation-hardening-w11.test.ts`.

2. **Canonical `61`-Shard `.github/workflows/mutation.yml` (Covering All `96` Existing Modules via `@anchor` Splits):**
   - Update workflow name (`61-Shard Phase 1 + 2A`), `inputs.shard` description, `summarize` job name (`Merge 61 Shards & Enforce Package Thresholds`), and `matrix.include` to the exact **`61` canonical shards** locked in `ADR 028` §3.2 (`19` kernel, `11` interchange, `15` leather, `1` horology `multi_shard: false`, `4` assembly, `11` cam), using Stage 0A's `scripts/resolve-mutation-ranges.mjs` `@<symbol>` anchors across all `8` split files (`dogleg-solver.ts`, `document-session.ts`, `feature-schema.ts`, `document-persistence.ts`, `nester.ts`, `squish-solver.ts`, `mate-solver.ts`, `milling-25d.ts`).
   - Add optional `vitest_config` field (`vitest.stryker-pure.config.ts` on the `5` pure-TS kernel shards, `''` elsewhere) and inject `if (process.env.VITEST_CONFIG) { baseCfg.vitest = { ...(baseCfg.vitest || {}), configFile: process.env.VITEST_CONFIG }; }` into `stryker.shard.tmp.json`. Keep `--concurrency 2` and `timeout-minutes: 90` intact.
   - Update the `summarize` step (`L362-372`) to pass **`--require-all-packages --require-all-shards`** whenever `inputs.shard` is empty (omitting both when `inputs.shard` is non-empty for single-shard diagnostics).
   - **Mandatory Local Mutant-Count Parity Spike:** Verify locally on the newly split files (`dogleg-solver.ts`, `document-session.ts`, `feature-schema.ts`, `document-persistence.ts`, `squish-solver.ts`, `mate-solver.ts`, `milling-25d.ts`) that `sum(splitShard.totalMutants) === fullFile.totalMutants` (`0` dropped, `0` duplicated).

3. **Strict Two-Layer Completeness Guard (`scripts/run-mutation-summary.mjs`, Backward-Compatible `schemaVersion: '1.0.0'`):**
   - Update `MUTATION_PACKAGES` to the exact **`61` canonical shards** from `ADR 028` §3.2.
   - Add `--require-all-shards` CLI flag and extend `summarizeMutationReports(inputs, options)` with `requireAllShards?: boolean` and `verifyMutatedFiles?: boolean`:
     - **Layer A (Exact Canonical Shard Completeness):** Reject duplicate `shardId` entries in any package (`duplicateShardIds.length > 0`). When `requireAllShards === true` OR (`requireAllPackages === true` AND inputs are NOT a single full-package desktop report `shardList.length === 1 && shardList[0].shardId === pkg.id`), assert every expected shard ID in `pkg.shards` is present; if any are missing, push `${pkg.packageName}: missing ${missingShards.length} required shard(s): ${missingShards.join(', ')}` -> `passedThreshold = false`, `allThresholdsPassed = false`, **CLI exits `1`**!
     - **Layer B (Exact `stryker.config.json::mutate` File Completeness):** Expand `meta.mutatedGlobs` against `path.join(REPO_ROOT, pkg.dir)` via a zero-dep pure-Node recursive glob walker; normalize keys in merged `report.files` (`\` -> `/`, strip leading `./` or `${pkg.dir}/`); run Layer B **strictly in complete-package contexts (`requireAllPackages || requireAllShards || isWholePackageSingleReport`)** (and allow explicit `verifyMutatedFiles: false` only for synthetic unit fixtures), so manual single-shard `workflow_dispatch` runs (`requireAllPackages: false`, `requireAllShards: false`, single shard ID `!== pkg.id`) NEVER false-positive exit `1`; when active and files are missing, push `${meta.packageName}: missing ${missingFiles.length} mutated file(s) from stryker.config.json: ...` -> `passedThreshold = false`, `allThresholdsPassed = false`, **CLI exits `1`**!
   - Preserve clean single-shard CI dispatch (`requireAllPackages: false`, `requireAllShards: false` -> exit `0`) and clean local desktop full-package runs (`shardId === pkg.id`, all configured files present -> exit `0`).

4. **`Q-04` ESLint `5 -> 6` Parallel Group Split (`scripts/run-lint.mjs`):**
   - Split critical-path `kernel-and-scripts` (`11.19 s`, `136` files) into:
     - `kernel-src-and-scripts`: `['packages/kernel/src', 'packages/kernel/scripts', 'scripts', 'eslint.config.mjs', '--max-warnings=0']` (`72` files — NEVER pass unmatched `packages/kernel/vitest*.config.ts` to ESLint 9 `--max-warnings=0`, which would emit `"File ignored because no matching configuration was supplied."` and exit `1`!)
     - `kernel-tests`: `['packages/kernel/tests', '--max-warnings=0']` (`64` files; `72 + 64 = 136` exact 100% union)
   - Keep groups 3–6 unchanged (`domain-interchange-leather`, `domain-horology-asm-cam`, `app-src`, `app-suites`). Verify live `npm run lint` finishes **`< 12.0 s`** with `0` warnings.

5. **Comprehensive Negative-Control & Partition Tests (`packages/kernel/tests/w11-group-q-tools.test.ts`):**
   - Update `LINT_GROUPS` expectation `5 -> 6` (proving `0` omitted, `0` duplicated files vs `eslint.config.mjs`).
   - Update `expectedShards` and `totalConfiguredShards` to **`61`**, `splitFileCount` to **`8`**, `totalMutatedFiles` to **`96`** (Phase 2A stays `80`), verify `vitest.stryker-pure.config.ts` exists (`testTimeout >= 15000`, `tsconfig.test.json` includes it, `0` OCCT test suites included), verify `mutation.yml` passes `--require-all-packages --require-all-shards`, and verify every resolved `@anchor` boundary across all `8` split files passes exact blank-line declaration & `999999` EOF checks.
   - Add mandatory negative-control unit & CLI tests (`A12` §3.3):
     1. Dropping `1` full-file shard (`kernel-solver-la-sparse`) under `requireAllPackages: true` / `--require-all-shards` -> `allThresholdsPassed === false`, **CLI exits `1`**;
     2. Dropping `1` line-range half (`cam-milling-25d-b` while keeping `cam-milling-25d-a/c/d`!) under `requireAllPackages: true` / `--require-all-shards` -> `allThresholdsPassed === false`, **CLI exits `1`**;
     3. Omitting `1` `stryker.config.json` mutated file from a full-package report (`verifyMutatedFiles: true`) -> `allThresholdsPassed === false`, **CLI exits `1`**;
     4. Single-shard dispatch (`requireAllPackages: false`, `requireAllShards: false`) and complete full-package desktop run (`shardId: 'horology'` with all `4/4` horology files) -> **exit `0`** (zero false positives!).

## Non-Goals
- Do not add `src/features/direct-edit-schema.ts` (Phase 16B Track C wires `96 -> 97` after Track B merges).
- Do not touch `packages/kernel/src/**`, `packages/*/stryker.config.json`, `packages/kernel/vitest.stryker.config.ts`, `packages/app/**`, `wasm/**`, or Coordinator-Only docs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
time npm run lint
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
*(Plus local Stryker score-protection check on the `5` pure-TS kernel shards and mutant-count parity on the newly split files.)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-track-a.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H12` `H12-T1`, `H12-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts`, `npm run verify`, and `npm run test:coverage` pass; `npm run lint` finishes **`< 12.0 s`** across `6` groups (`0` warnings); `node scripts/check-bundle-size.mjs` reports strictly **`+0 B` vs Stage 0B (`<= 480,000 B`)**, `3` `.js` assets, unchanged WASM, and `dist/sw.js <= 2,750 B`; local Stryker confirms `@sjcad/kernel >= 59.0% >= 58.0%`, `0` `RuntimeError`s, and exact mutant-count parity across all `8` split files; certified by **both `@jay` and `@hamilton` (`H12-T1`, `H12-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track A's allowlist (`A ∩ B = ∅`), `0` `thresholds.break` floors were lowered, `packages/*/stryker.config.json` and `packages/*/src/**` have zero diffs, and `w11-group-q-tools.test.ts` proves all `61` shards cover `96/96` pure-TS modules with `0` gaps and `0` overlaps.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` CLI & unit tests prove (a) dropping `1` full-file shard exits `1`; (b) dropping `1` line-range half (`cam-milling-25d-b`) exits `1` even when sibling halves pass; (c) omitting `1` `stryker.config.json` file exits `1`; and (d) single-shard `workflow_dispatch` and complete single-package desktop runs exit `0` with zero false positives.
