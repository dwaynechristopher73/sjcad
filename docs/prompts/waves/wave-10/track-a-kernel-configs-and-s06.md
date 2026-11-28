# Wave 10 Phase 10A — Track A (`W10-KERNEL-CONFIGS-AND-S06`, `feat/wave-10-track-a`) — Headless Configurations Engine, `S-06` Sparse Solver Guard & Promotion (`80/25/7`), and `MG-5` Out-of-Git Voron 2.4 Corpus Harness

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical IEEE-754 `mm`, `horology`/`machining`/`leather` profiles, strict headless kernel)*
- `docs/decisions/020-wave-10-golden-projects-configurations-and-s06.md` *(§1–§4 locked `v1` schema, `DENSE_DIAGNOSTIC_MAX_VARS = 256`, `80/25/7` promotion, and `MG-5` `GPL-3.0-only` policy)*
- `docs/research/R13-wave-10-golden-projects-configurations-and-s06.md` *(§2.2 exact `DocumentConfigurationTable` & command contracts; §3.4 `VoronDesign/Voron-2@45128487e8e8e4aa113bb2cbfdf5bf6752d242d3`; §4 `S-06` Phase 3 guard & registry diff)*
- `docs/analysis/A6-wave-10-p18-headroom-memory-and-golden-metrology.md` *(§2.2 `cad.worker` budget; §3.1/§3.3 `MG-5` & `S-06` memory/latency envelopes; §5.1/§5.3 Brief `H6` gates)*
- `docs/prompts/waves/wave-10/WAVE-10-MANIFEST.md` *(Phase 10A Disjoint File Ownership `A ∩ B = ∅`)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-10-track-a` (branched off clean `c7b6cad` `main`, `workspace: "share"`).
- **Slice Class:** `headless/kernel` *(strictly inside `packages/kernel/**` — zero DOM/Three.js/UI/interchange edits!)*.
- **Context Budget:** Target `52–62%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-track-a.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/parameters/configurations.ts` *(new)*
  - `packages/kernel/src/parameters/{parameter-types,index}.ts`
  - `packages/kernel/src/document/{feature-schema,document-session,document-persistence}.ts`
  - `packages/kernel/src/index.ts`
  - `packages/kernel/src/sketch/solver/dogleg-solver.ts`
  - `packages/kernel/src/bench/{metric-registry,corpus-manifest}.ts`
  - `packages/kernel/scripts/{fetch-corpora,replay-corpora,run-benchmarks}.mjs`
  - `packages/kernel/tests/configurations.test.ts` *(new)*
  - `packages/kernel/tests/{sparse-linear-algebra,bench-registry,bench-corpus-manifest}.test.ts`
  - `packages/kernel/tests/bench-perf.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-track-a.md`
- **Forbidden Files (enforces `A ∩ B = ∅` & Coordinator Shared State):** ALL `packages/{interchange,leather,horology,assembly,cam,app}/**`, `scripts/check-bundle-size.mjs`, `package.json`, `package-lock.json`, `packages/*/package.json`, `docs/{architecture,decisions,benchmarks,roadmap,prompts,handson}/**`, `docs/handoffs/CURRENT-STATE.md`, `wasm/**`, `.github/**`.

---

## Goal
Based on the architecture, research specs, and disjoint allowlist above, ship the additive `v1` headless **Configurations & Design Tables** engine (`G-11` #1 / `OR-05`), implement the mandatory **`DENSE_DIAGNOSTIC_MAX_VARS = 256`** sparse Phase 3 diagnostic guardrail in `dogleg-solver.ts`, promote **`S-06`** (`DECLARED_GAP -> MUST_MATCH`, `p95 <= 50 ms`, `80/25/7`), and register the license-hygienic out-of-git **`MG-5` Voron 2.4** (`GPL-3.0-only`) corpus harness with **`P-13 = 0`**, **`E-04` 100% `v0`/`v1` compatibility**, and **`cad.worker <= 290,500 B`** (leaving headroom for Track C's `<= 292,500 B` cap).

## Technical Specification

1. **Additive `v1` Configurations & Design Tables (`packages/kernel/src/parameters/configurations.ts`, `parameter-types.ts`, `feature-schema.ts`, `document-session.ts`, `document-persistence.ts`, `R13` §2.2):**
   - Keep `CURRENT_DOCUMENT_SCHEMA_VERSION = 1` unchanged. Add optional `readonly configurations?: DocumentConfigurationTable | undefined;` to `DocumentState` (`feature-schema.ts:991`, omitting the key when empty/null in `cloneDocumentState` & serialization so `E-04` `v0`/`v1` fixtures stay 100% unchanged).
   - Extend `ParameterErrorCode` (`parameter-types.ts:11–21`) with `'UNKNOWN_CONFIGURATION' | 'DUPLICATE_CONFIGURATION' | 'INVALID_CONFIGURATION_CSV'`.
   - Implement `DocumentConfigurationRow` (`id` slug `/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/`, `name`, `parameterOverrides`, optional `suppressedFeatureIds`, optional `description`) and `DocumentConfigurationTable` (`activeConfigurationId`, `rows`) in `configurations.ts`, re-exported via `parameters/index.ts` and `kernel/src/index.ts`.
   - Add 4 undoable `DocumentCommand` variants (`SET_ACTIVE_CONFIGURATION`, `UPSERT_CONFIGURATION`, `DELETE_CONFIGURATION`, `IMPORT_CONFIGURATION_TABLE`) executed through `DocumentSession.execute()` snapshot history (`F-07` deterministic undo/redo, atomic pre-mutation validation).
   - In `DocumentSession.#syncCache()` (`document-session.ts:2972–3065`): union active row's `suppressedFeatureIds` with `feature.suppressed` (inheriting downstream suppression cascade & `#releaseCachedBody` eviction -> `P-13 = 0`) and merge `parameterOverrides` expressions on top of `UserParameterSpec.expression` before `evaluateParameterTable()` (`<= 1e-12 mm` / `<= 1e-12 rad` override parity). Guard `DELETE_PARAMETER` (reject unless `unbindReferences: true`, which strips matching override keys) and prune `suppressedFeatureIds` on `DELETE_FEATURE`.
   - Validate `rawDoc['configurations']` in `document-persistence.ts:1555–1566` (reject duplicate IDs, dangling `activeConfigurationId`, unknown override parameter names, or cyclic/unit-mismatch expressions via `DocumentMigrationError('INVALID_SCHEMA', ...)`).
   - Implement `K-08` deterministic RFC 4180 LF-only CSV codec (`id,name,<sortedParams>,@suppress,description`, zero timestamps): `exportConfigurationsToCsv`, `parseConfigurationsFromCsv`, plus headless factory `generateBeltSizeFamilyConfigurations()` producing exact **18 US (`26–60 in`) + 13 EU (`70–130 cm`) = `31` belt configurations**.
   - Add `packages/kernel/tests/configurations.test.ts` testing `E-04` `v0`/`v1` compatibility, override + derived-equation evaluation (`<= 1e-12`), feature-suppression cascade (`P-13 = 0`), multi-step undo/redo, CSV/JSON `K-08` round-trip, invalid CSV/cycle rejection, and 31-row belt factory.

2. **`S-06` Mandatory Phase 3 Guardrail & Promotion (`dogleg-solver.ts`, `metric-registry.ts`, `bench-registry.test.ts`, `bench-perf.ts`, `run-benchmarks.mjs`, `sparse-linear-algebra.test.ts`, `R13` §4 & `A6` §3.3):**
   - In `packages/kernel/src/sketch/solver/dogleg-solver.ts:2020–2105`, add `const DENSE_DIAGNOSTIC_MAX_VARS = 256;`. Keep `nc <= 256` dense Jacobi SVD + Column-Pivoted QR **100% bit-exact** (`S-04` `30/30` seeded faults unchanged). For `nc > 256` when `analyzeConvergedFullRank()` returns `null` or `!converged`, skip dense `Float64Array(mc * nc)` allocation and `computeSvd` entirely; execute an `O(nnz)` sparse Phase 3 diagnostic fallback (`|r[row]| > solverTol` -> `conflictingSet` + `over_constrained_conflicting`; converged rank-deficient / `mc > nc` -> excess/zero-pivot rows into `redundantSet` + `over_constrained_redundant`, `< 50 ms`).
   - Add Vitest regressions in `packages/kernel/tests/sparse-linear-algebra.test.ts` proving a `1,000`-var sketch with (a) `1` redundant bar and (b) `1` conflicting bar solves/diagnoses in `< 50 ms` with zero dense SVD stall while `nc <= 256` `S-04` diagnostics stay bit-exact.
   - Promote `S-06` in `metric-registry.ts:64,314–329` from `DECLARED_GAP` to `MUST_MATCH` (`target: 50`, `<= 50 ms (p95) at 1,000 coupled vars, residual <= 1e-6 mm, 0 branch flips`, `gate: 'bench'`, `hostClass: 'desktop'`, `milestone: 'Wave 10'`, keep `source: 'B'` & `[B] Unverified — needs spike` baseline tag, remove `gapReason`). Update `bench-registry.test.ts` (`37–39,63–74,205–251`: `80 MUST_MATCH | 25 BEAT | 7 DECLARED_GAP`).
   - Add `benchmarkS06LargeSketch()` in `packages/kernel/tests/bench-perf.ts` (asserting `p95 <= 50 ms`, `maxResidual <= 1e-6 mm`, `0` branch flips at `1,000` coupled vars in `horology`/`machining`, `P-13 = 0`) and wire it into `runTimedPerformanceBenchmarks()` & `run-benchmarks.mjs`.

3. **`MG-5` Out-of-Git `GPL-3.0-only` Voron 2.4 Corpus Harness (`corpus-manifest.ts`, `fetch-corpora.mjs`, `replay-corpora.mjs`, `bench-corpus-manifest.test.ts`, `R13` §3.4 & `A6` §3.1):**
   - Append `'voron-2.4'` to `CORPUS_IDS` (`corpus-manifest.ts:4`) with `license: 'GPL-3.0-only'`, `redistributionAllowed: false`, `pinnedRef: 'VoronDesign/Voron-2@45128487e8e8e4aa113bb2cbfdf5bf6752d242d3'`, `cacheSubdir: 'voron-2.4'`, `metricIds: ['A-03', 'P-10', 'P-12', 'P-14']`, `downloadUrls: { 'VORON2.4_Assembly.step.zip': 'https://raw.githubusercontent.com/VoronDesign/Voron-2/45128487e8e8e4aa113bb2cbfdf5bf6752d242d3/CAD/VORON2.4_Assembly.step.zip' }`, `sha256Checksums: { 'VORON2.4_Assembly.step.zip': PENDING_SHA256_PIN }`.
   - In `fetch-corpora.mjs`: add zero-dep deflate ZIP extraction (`node:zlib::inflateRawSync` or `unzip -o` fallback) for `.zip` archives after SHA-256 verification and `.license-ack.json` write.
   - In `replay-corpora.mjs`: add self-contained `replayVoron24Assembly()` using `packages/kernel`'s own `initKernel()` -> `kernel.importStep(stepText)` + `countStepSolidBodies(stepText)` + `kernel.isValidShape` + `kernel.tessellateShape` + `process.memoryUsage().rss` + explicit OOM/`> 2.5 GB` catch + `finally` `releaseShape` (`P-13 = 0`). When `.corpus-cache/voron-2.4/` is absent or unaccepted, return `{ corpusId: 'voron-2.4', status: 'skipped', skipped: SKIPPED_NOT_CACHED_REASON, result: null, leakedHandles: 0 }` with exit `0` and **`0` network calls**.
   - Update `bench-corpus-manifest.test.ts` (`CORPUS_IDS` now 4 entries; test `voron-2.4` `GPL-3.0-only` `redistributionAllowed: false`, offline uncached skip with `0` network calls, and synthetic temp-cache replay with `P-13 = 0`).

## Non-Goals
- Do not touch `packages/interchange/**`, `packages/app/**`, `SCORECARD.md`, `ADR 011`, or commit any Voron CAD asset to Git.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-track-a.md`. PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H6` `A6` §5.1/§5.3 `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/skipped, `boundaries.test.ts` `5/5`, `E-04` `v0`/`v1` fixtures green); `configurations.test.ts` proves `<= 1e-12` override math, undo/redo, `K-08` CSV round-trip, 31-size belt factory, and `P-13 = 0`; `bench-registry.test.ts` verifies **`80/25/7`**; `check-bundle-size.mjs` reports `cad.worker <= 290,500 B` & total App JS `<= 490,000 B` across `3` `.js` assets; certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside `packages/kernel/**` + Track A handoff (`A ∩ B = ∅`), and `git ls-files` contains zero `GPL-3.0-only` Voron files.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Solving a `1,000`-var sketch with `1` redundant bar and `1` conflicting bar finishes in `< 50 ms` via `DENSE_DIAGNOSTIC_MAX_VARS = 256` (while `S-04` `nc <= 256` stays bit-exact); invalid/cyclic configuration CSV throws `ParameterError('INVALID_CONFIGURATION_CSV')`; and `replayVoron24Assembly()` on an empty cache returns `status: 'skipped'` with `0` network calls.
