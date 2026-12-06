# Wave 18 Phase 18A — Track A (`W18-Q01-MARGIN-AND-RATCHETS`, `feat/wave-18-track-a`) — `Q-01` `87 -> 89` Shard Margin Hardening, `mutation.yml:584` Drift Fix & Locked Upward `ADR 013` Floor Ratchets

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened floors or tolerances)*
- `docs/decisions/030-wave-18-v1-7-architecture.md` *(§1 `P-18 <= 478,000 B` `+0 B` cap; §2 verified `@parseDxfCutGeometry` split, `interchange-verify-3d-comp` file-pair split, `mutation.yml:584` fix + permanent guard, canonical locked `60/45/40/33/61/28` floor ratchet table & `w11-group-q-tools.test.ts:518-525` sync)*
- `docs/research/R21-wave-18-v1-7-scope.md` *(§6.1 exact verified `@parseDxfCutGeometry` line proof `L538–541` & drift guard)*
- `docs/analysis/A14-wave-18-p18-headroom-and-v1-7-metrology.md` *(§2.1 live 2-vCPU CI run `47598518083` timing & mutant-weighted ratchet margin table; §3.2 Brief `H14-T1`, `H14-T3`)*
- `docs/prompts/waves/wave-18/WAVE-18-MANIFEST.md` *(Phase 18A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisites:** Mandatory Stage 0 (`chore/wave-18-seam-prep`) MUST be merged green onto `main` (`P-18 <= 478,000 B`) before branching. Runs in parallel with Tracks B and C (`A ∩ B = A ∩ C = B ∩ C = ∅`, 100% independent CI).
- **Branch & Worktree:** `feat/wave-18-track-a` (branched off post-Stage-0 `main`, `workspace: "share"`).
- **Context Budget:** Target `40–52%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `.github/workflows/mutation.yml` *(`87 -> 89` shards + `L1`/`L12`/`L584` `"Merge 89 Shards"` sync)*
  - `scripts/run-mutation-summary.mjs` *(`87 -> 89` canonical shard registry matching `mutation.yml` 1:1)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`89` shards, `17` split files, `100` modules, `L518-525` locked floors `60/45/40/33/61/28`, `@parseDxfCutGeometry` test, permanent `mutation.yml` title/summarize count guard)*
  - `packages/kernel/stryker.config.json` *(`thresholds.break: 58 -> 60` ONLY)*
  - `packages/interchange/stryker.config.json` *(`thresholds.break: 36 -> 45` ONLY)*
  - `packages/leather/stryker.config.json` *(`thresholds.break: 36 -> 40` ONLY)*
  - `packages/assembly/stryker.config.json` *(`thresholds.break: 59 -> 61` ONLY)*
  - `packages/cam/stryker.config.json` *(`thresholds.break: 25 -> 28` ONLY — do NOT edit `mutate`!)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-a.md`
- **Strictly Forbidden:** `packages/horology/**` *(HOLD `33%`!)*, `packages/kernel/{src/**,scripts/**,vitest.stryker*.config.ts}`, `packages/kernel/tests/{bench-fusion-remediation,step-healing,bench-registry}.test.ts`, `packages/cam/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/{interchange,leather,assembly}/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/app/**`, `scripts/{check-bundle-size,run-lint}.mjs`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 030` §2, `R21` §6.1, `A14` §2.1/§3.2, and disjoint allowlist above, split SJ Cad's two `> 42 min` 2-vCPU CI `Q-01` shards into four `~18–27 min` shards (`87 -> 89` canonical shards across `17` split files and `100` pure modules), fix the stale `"Merge 85 Shards"` job name at `.github/workflows/mutation.yml:584` with a permanent regression guard, apply the **5 locked upward `ADR 013` floor ratchets** (`kernel 60%`, `interchange 45%`, `leather 40%`, `assembly 61%`, `cam 28%`) while **holding `@sjcad/horology` at `33%`**, hold **`P-18 <= 478,000 B` (`+0 B` vs Stage 0, `+0 B` WASM)**, and pass **`H14-T1` & `H14-T3`**.

## Technical Specification

1. **Split Both `> 42 min` Shards in `.github/workflows/mutation.yml` & `scripts/run-mutation-summary.mjs` (`87 -> 89` Shards):**
   - Replace `interchange-verify-laser` (`src/verify/laser-2d-verifier.ts`) with two `@<symbol>`-anchored shards (`16 -> 17` split files):
     - **`interchange-verify-laser-svg`**: `mutate: 'src/verify/laser-2d-verifier.ts:1-@parseDxfCutGeometry'`
     - **`interchange-verify-laser-dxf`**: `mutate: 'src/verify/laser-2d-verifier.ts:@parseDxfCutGeometry-999999'`
   - Replace `interchange-verify-3d-comp` (`4` files) with two clean file-pair shards:
     - **`interchange-verify-3d-mesh`**: `mutate: 'src/verify/mesh-3dp-verifier.ts,src/verify/certificate.ts'`
     - **`interchange-verify-coupon-comp`**: `mutate: 'src/verify/coupon-generator.ts,src/3d/material-compensation.ts'`
   - Update `.github/workflows/mutation.yml` `L1` (`89-Shard Phase 1 + 2A`), `L12` (`empty = all 89 parallel shards`), and stale **`L584` (`name: Merge 89 Shards & Enforce Package Thresholds`)**. Keep `--concurrency 2`, `timeout-minutes: 90`, `--require-all-packages --require-all-shards`, and all `vitest_config` fields intact.
   - Sync `MUTATION_PACKAGES` (`interchange.shards`: `19 -> 21`, total `87 -> 89`) in `scripts/run-mutation-summary.mjs` 1:1 with `mutation.yml`.

2. **Apply Canonical Upward-Only `ADR 013` Floor Ratchets (`5` Packages Up, `@sjcad/horology` Held at `33%`):**
   - Edit ONLY `thresholds.break` in the 5 authorized `stryker.config.json` files (leave `mutate`, `timeoutMS: 5000`, `timeoutFactor: 2.0`, `high`, and `low` 100% untouched!):
     - `packages/kernel/stryker.config.json`: `58 -> 60`
     - `packages/interchange/stryker.config.json`: `36 -> 45`
     - `packages/leather/stryker.config.json`: `36 -> 40`
     - `packages/assembly/stryker.config.json`: `59 -> 61`
     - `packages/cam/stryker.config.json`: `25 -> 28`
   - Leave `packages/horology/stryker.config.json` **100% untouched at `33`** (`33.27%` live = `+2` mutant margin; bumping to `34` would immediately fail CI!).

3. **Update Partition Validator & Add Permanent `mutation.yml` Title-Drift Guard (`packages/kernel/tests/w11-group-q-tools.test.ts`):**
   - Update `lockedFloors` (`L518-525`) to `{ kernel: 60, interchange: 45, leather: 40, horology: 33, assembly: 61, cam: 28 }`.
   - Update `expectedShards` (`L620-709`), `totalConfiguredShards` (`L717`), `parsedShards` (`L724`, `L1322`), and `buildComplete87ShardInputs` -> `buildComplete89ShardInputs` (`L1328`) to **`89`** (`interchange` `21` shards), and update `expect(splitFileCount).toBe(17)` (`L880`; `totalMutatedFiles` remains `100`, Phase 2A `totalPureModules` remains `83`).
   - Add an explicit `@parseDxfCutGeometry` resolution assertion for `packages/interchange/src/verify/laser-2d-verifier.ts` inside the split-file resolution test (`L892+`, updating the test title to `17 split files`).
   - **Permanent Drift Guard:** Add explicit assertions proving `mutationYml` contains `` `(${expectedShards.length}-Shard Phase 1 + 2A)` ``, `` `all ${expectedShards.length} parallel shards` ``, and `` `Merge ${expectedShards.length} Shards & Enforce Package Thresholds` `` so stale workflow headers/job names like `"Merge 85 Shards"` fail unit tests immediately!
   - Update the `lowKernel` comment (`L1296`: `below 60% MUST fail`; `40% < 60%` still fails cleanly!).

4. **Mandatory Local Mutant-Count Parity & Split-Shard Stryker Proof:**
   - Run `scripts/resolve-mutation-ranges.mjs` and `@stryker-mutator/instrumenter` (or local Stryker) on `interchange-verify-laser-svg` + `interchange-verify-laser-dxf` proving `sum(splitMutants) === fullFileMutants` (`delta = 0`), `0` overlapping mutant keys, and `0` `RuntimeError`s; run local Stryker on `interchange-verify-3d-mesh` & `interchange-verify-coupon-comp` confirming `0` `RuntimeError`s.

## Non-Goals
- Do not add Turning CAM modules or `cam-turning-*` shards (Phase 18B Track D wires `89 -> 91` shards / `100 -> 104` pure modules after Track C merges).
- Do not modify `packages/horology/stryker.config.json`, `packages/kernel/src/bench/metric-registry.ts`, `packages/kernel/tests/bench-registry.test.ts`, `packages/app/**`, `wasm/**`, or Coordinator-Only docs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
npm run verify
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
*(Plus local `@stryker-mutator/instrumenter` `delta === 0` proof on `laser-2d-verifier.ts` and local Stryker execution on the 4 new interchange split shards verifying `0` `RuntimeError`s!)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-a.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H14` `H14-T1`, `H14-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts` (`89` shards, `17` split files, `100` pure modules, `60/45/40/33/61/28` locked floors, `mutation.yml` title/summarize count assertions) and `npm run verify` pass; `node scripts/check-bundle-size.mjs` reports **`<= 478,000 B`** (`+0 B` vs Stage 0, `3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,750 B`); local mutant-count parity confirms `delta === 0` on `laser-2d-verifier.ts` and `0` `RuntimeError`s on all 4 new shards; certified by **both `@jay` and `@hamilton` (`H14-T1`, `H14-T3`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track A's allowlist (`A ∩ B = A ∩ C = ∅`), `packages/horology/stryker.config.json` has zero diffs (held at `33%`), `packages/cam/stryker.config.json::mutate` has zero diffs, `0` floors were lowered, and `packages/app/**`, `packages/kernel/src/**`, and `wasm/**` have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` proves (a) stale `Merge 85 Shards` / mismatched header counts would fail immediately, (b) `laser-2d-verifier.ts:@parseDxfCutGeometry` resolves contiguously with `0` gap/overlap, and (c) missing/duplicate shards and `kernelScore < 60%` fail `run-mutation-summary.mjs` with exit code `1`.
