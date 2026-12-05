# Wave 17 Phase 17A — Track A (`W17-Q01-CI-CLOSURE`, `feat/wave-17-track-a`) — Canonical `83`-Shard `Q-01` 2-vCPU CI Closure (`12/12` `> 45 m` + `2` `> 40 m` Shards Resolved), `#execute*` & `assertAdvancedFeatureParamsRuntimeShape` Extractions & Kernel Stryker Cleanup

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened floors or tolerances)*
- `docs/decisions/029-wave-17-v1-6-architecture.md` *(§1 `P-18 <= 482,000 B` cap & `P-07 <= 500 ms` hot-path guard; §2 Canonical `66 -> 83` shard table, `#execute*` & `assertAdvancedFeatureParamsRuntimeShape` extractions, `vitest.stryker.config.ts` exclusions, and `w11-group-q-tools.test.ts:844` class-method regex alignment)*
- `docs/research/R20-wave-17-v1-6-scope.md` *(§3.1 exact `#executeFeatureCommand`/`#executeParameterCommand`/`#executeConfigurationCommand`, `assertAdvancedFeatureParamsRuntimeShape`, and verified `@<symbol>` split patterns)*
- `docs/analysis/A13-wave-17-p18-headroom-and-v1-6-metrology.md` *(§1.4 `<= 482,000 B` cap; §2.1 live run `47511538813` 66-shard audit; §4 Brief `H13-T1`, `H13-T2`)*
- `docs/prompts/waves/wave-17/WAVE-17-MANIFEST.md` *(Phase 17A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisites:** Wave 17 plan (`docs/plan-wave-17`) merged onto `main` (`Stage 0 NOT REQUIRED` per `A13` §1). Runs in parallel with Tracks B and C (`A ∩ B = A ∩ C = B ∩ C = ∅`, 100% independent CI).
- **Branch & Worktree:** `feat/wave-17-track-a` (branched off post-plan `main`, `workspace: "share"`).
- **Context Budget:** Target `48–60%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/src/document/document-session.ts` *(zero-behavior-change `#executeFeatureCommand`/`#executeParameterCommand`/`#executeConfigurationCommand` extraction right above `execute()`)*
  - `packages/kernel/src/document/document-persistence.ts` *(zero-behavior-change `assertAdvancedFeatureParamsRuntimeShape` extraction immediately below `assertFeatureParamsRuntimeShape`)*
  - `packages/kernel/vitest.stryker.config.ts` *(append `'tests/infra-wasm-2-direct-edit.test.ts'` and `'tests/corpus/**'` to `exclude`)*
  - `.github/workflows/mutation.yml` *(`66 -> 83` canonical `@<symbol>` shards covering `97` pure modules across `15` split files)*
  - `scripts/run-mutation-summary.mjs` *(`66 -> 83` canonical shard registry matching `mutation.yml` 1:1)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`83` shards, `15` split files, `97` modules, `L844` class-method regex alignment matching `resolve-mutation-ranges.mjs:35`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-a.md`
- **Strictly Forbidden:** `packages/kernel/src/{adapter/**,bench/**,port/**,features/**,sketch/**,topology/**,index.ts}`, `packages/kernel/scripts/**`, `packages/kernel/stryker.config.json`, `packages/kernel/vitest.stryker-pure.config.ts`, `packages/kernel/tests/{bench-fusion-remediation,step-healing,bench-registry}.test.ts`, `packages/{interchange,leather,horology,assembly,cam,app}/**`, `scripts/{check-bundle-size,run-lint}.mjs`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 029` §1–§2, `R20` §3.1, `A13` §2.1/§4, and disjoint allowlist above, close SJ Cad's 2-vCPU CI `Q-01` StrykerJS suite to true `100%` `<= 45.00 min`/shard (`66 -> 83` canonical shards addressing ALL `12/12` `> 45.00 m` shards plus `2` proactive `> 40.00 m` jitter guards across `15` split files and `97` pure modules, `0` desktop fallbacks, `0` `RuntimeError`s, `0` weakened floors), execute the two surgical zero-behavior-change monolith extractions (`document-session.ts` & `document-persistence.ts`), trim raw C++-binding overhead from `packages/kernel/vitest.stryker.config.ts`, hold **`P-18 <= 482,000 B`** (`+0 B` WASM, `dist/sw.js <= 2,750 B`), and pass **`H13-T1` & `H13-T2`**.

## Technical Specification

1. **Zero-Behavior-Change `DocumentSession.execute()` Decomposition (`packages/kernel/src/document/document-session.ts` `L5446-6138`):**
   - Extract three private class methods immediately above `execute(command: DocumentCommand): DocumentEvaluation`, each at 2-space indent preceded by `  }` and a single blank line (matching `scripts/resolve-mutation-ranges.mjs::buildDeclarationRegexes('#...')` 100%):
     - **`#executeFeatureCommand(command)`**: `'ADD_FEATURE'`, `'UPDATE_FEATURE'`, `'DELETE_FEATURE'`, `'TOGGLE_FEATURE_VISIBILITY'`, `'SET_FEATURE_SUPPRESSED'`, `'SET_ROLLBACK'`, `'SET_PRECISION_PROFILE'`, `'REORDER_FEATURE'` -> `{ readonly nextState: DocumentState; readonly addedId: FeatureId | null }`.
     - **`#executeParameterCommand(command)`**: `'SET_PARAMETER'`, `'DELETE_PARAMETER'`, `'SET_FEATURE_PARAMETER_BINDING'`, `'CLEAR_FEATURE_PARAMETER_BINDING'` -> `DocumentState`.
     - **`#executeConfigurationCommand(command)`**: `'SET_ACTIVE_CONFIGURATION'`, `'UPSERT_CONFIGURATION'`, `'DELETE_CONFIGURATION'`, `'IMPORT_CONFIGURATION_TABLE'` -> `DocumentState`.
   - Keep `execute(command)` (~35 LOC) calling `#assertActive()`, cloning `prevState`/`prevRedo`, dispatching to the 3 helpers, pushing undo / clearing redo, and returning `#buildEvaluation(addedId)` inside the existing transactional rollback `try/catch`.
   - Preserve exact behavior across `F-07` (1,000-sequence undo/redo hash parity), `F-08` (warm==cold rebuild parity), `P-13 = 0`, and `P-18 <= 482,000 B`.

2. **Zero-Behavior-Change `assertFeatureParamsRuntimeShape()` Decomposition (`packages/kernel/src/document/document-persistence.ts` `L244-1141`):**
   - Keep primitive/sketch/basic/datum/pattern kinds (`'box'`..`'circularPattern'`, `L244-573`) inside `assertFeatureParamsRuntimeShape`, delegating `default:` to a new top-level helper **`function assertAdvancedFeatureParamsRuntimeShape(kind: FeatureKind, params: Record<string, unknown>, id: string): void`** (`'loft'`..`'moveCopyBody'`, `L574-1141`) placed immediately below `assertFeatureParamsRuntimeShape` after `}` + blank line.
   - Preserve identical `RangeError` messages and validation semantics across every `FeatureKind`.

3. **Kernel Stryker Wasted-Suite Cleanup (`packages/kernel/vitest.stryker.config.ts`):**
   - Append `'tests/infra-wasm-2-direct-edit.test.ts'` (raw C++ `occt-wasm@5.18.6-sjcad.2` binding test; keep `tests/direct-face-edit.test.ts` included!) and `'tests/corpus/**'` to `exclude` (immediately after `'tests/infra-wasm-1-custom-occt.test.ts'` at `L43`).

4. **Canonical `83`-Shard `.github/workflows/mutation.yml` & `scripts/run-mutation-summary.mjs`:**
   - Update workflow name (`83-Shard Phase 1 + 2A`), `inputs.shard` description (`83 parallel shards`), `summarize` job name (`Merge 83 Shards & Enforce Package Thresholds`), and `matrix.include` to the exact **`83` canonical shards** locked in `ADR 029` §2.2 (`29` kernel, `17` interchange, `17` leather, `1` horology `multi_shard: false`, `4` assembly, `15` cam) covering all `97` existing pure-TS modules across **`15` split files** (`dogleg-solver.ts`, `document-session.ts`, `feature-schema.ts`, `document-persistence.ts`, `knife-kinematics.ts`, `export-2d-ir.ts`, `dxf-exporter.ts`, `nester.ts`, `squish-back.ts`, `squish-solver.ts`, `mate-solver.ts`, `gcode-core.ts`, `backplot-verifier.ts`, `tridexel-collision.ts`, `milling-25d.ts`).
   - Keep `vitest_config: 'vitest.stryker-pure.config.ts'` unchanged on the `6` pure-TS kernel shards (`kernel-solver-dogleg-a/b`, `kernel-solver-la`, `kernel-solver-sparse`, `kernel-constraints`, `kernel-profile-extract`), keep `--concurrency 2`, `timeout-minutes: 90`, `--require-all-packages --require-all-shards`, and all `6/6` `thresholds.break` floors 100% intact.
   - Sync `MUTATION_PACKAGES` in `scripts/run-mutation-summary.mjs` (`L15-128`) 1:1 with the exact `83` shard IDs (preserving Layer A + Layer B completeness guard and `isTypeOnlyTsFile()`).

5. **Partition Validator & Class-Method Regex Alignment (`packages/kernel/tests/w11-group-q-tools.test.ts`):**
   - Update `expectedShards`, `totalConfiguredShards`, `parsedShards` (`L688`/`L696`/`L703`/`L1238`), and `buildComplete66ShardInputs` -> `buildComplete83ShardInputs` / `fullInputs` (`L1244`/`L1301`) expectations to **`83`** (`ADR 029` §2.2 exact order), and update `expect(splitFileCount).toBe(15)` (`L857`; `totalMutatedFiles` remains `97`, Phase 2A remains `80`).
   - Update `L844`'s `nextLine` boundary regex to also accept standard 2-space class method declarations (`|^ {2}[A-Za-z_$][A-Za-z0-9_$]*\s*(?:<[^>]*>)?\s*\(`), matching `scripts/resolve-mutation-ranges.mjs:35` so `tridexel-collision.ts:@buildPreviewMesh` passes cleanly without modifying `packages/cam/src/**`.
   - **Mandatory Local Mutant-Count Parity Spike:** Run Stryker locally on the refactored/newly split files (`document-session.ts` `h1`/`h2`/`h3` + `d1`/`d2`, `document-persistence.ts` `a1`/`a2`, and representative newly split files) verifying `sum(splitShard.totalMutants) === unsplitFile.totalMutants` (`delta = 0`), `0` `RuntimeError`s, and `0.00 pp` score erosion after excluding `infra-wasm-2-direct-edit.test.ts`.

## Non-Goals
- Do not add `D-02` drawing modules or `interchange-2d-drawing-pdf` (Phase 17B Track D wires `83 -> 84` shards / `97 -> 100` modules after Track C merges).
- Do not modify `packages/kernel/src/adapter/occt-wasm-kernel.ts`, `packages/kernel/src/bench/**`, `packages/*/stryker.config.json`, `packages/app/**`, `scripts/run-lint.mjs`, `wasm/**`, or Coordinator-Only docs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
time npm run lint
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts packages/kernel/tests/bench-group-f.test.ts
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
*(Plus local Stryker mutant-count parity check on refactored `document-session.ts` & `document-persistence.ts`.)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-a.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H13` `H13-T1`, `H13-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts` (all `83` shards, `15` split files, `97` pure modules, `0` gaps/overlaps), `bench-group-f.test.ts` (`F-07`/`F-08` `100%` hash parity, `P-13 = 0`), `npm run verify`, and `npm run test:coverage` pass; `npm run lint` finishes `< 12.0 s` (`0` warnings); `node scripts/check-bundle-size.mjs` reports **`<= 482,000 B`** (`3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,750 B`); local Stryker confirms exact mutant-count parity (`delta = 0`, `0` `RuntimeError`s); certified by **both `@jay` and `@hamilton` (`H13-T1`, `H13-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track A's allowlist (`A ∩ B = A ∩ C = ∅`), `0` `thresholds.break` floors were lowered, `packages/*/stryker.config.json`, `occt-wasm-kernel.ts`, and `wasm/**` have zero diffs, and every `@<symbol>` anchor resolves cleanly via `scripts/resolve-mutation-ranges.mjs`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Transactional rollback on throwing commands inside `DocumentSession.execute()` remains bit-identical (`F-07`/`F-08`), `document-persistence.ts` rejects malformed advanced feature params with identical `RangeError` diagnostics, and `w11-group-q-tools.test.ts` negative controls prove missing/duplicate shards and missing mutated files still exit `1`.
