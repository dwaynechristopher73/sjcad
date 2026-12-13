# Wave 28 Phase 28B — Track C (`W28-APP-INTEGRATION-AND-V1-17`, `feat/wave-28-track-c`) — Root Barrel & `110 -> 112`-Shard `Q-01`, `52 -> 52` Worker RPCs (`0` `main.ts`/`cad-client.ts`/`viewport/**` Edits), Contextual Zero-Drift `HorologyPanel` UI, `OR-14` (`740 -> 750` / `33`), `OR-18` (`79 -> 81`, `"1.17.0"`), E2E (`58 -> 59`) & Layer 2 Script `31` (`131 -> 135`)

## Context

- **Role:** `@washington` / `@continental-builder` (Phase 28B Sole Integrator — branched off post-Phase-28A `main` AFTER Stage 0A, Track A, and Track B have all merged).
- **Authority:** [ADR 040](../../../decisions/040-wave-28-v1-17-architecture.md) §4 · [R31](../../../research/R31-wave-28-v1-17-scope.md) §2.2, §3.1, §3.4, §4.3–§4.5, §5 · [A24](../../../analysis/A24-wave-28-p18-headroom-and-v1-17-metrology.md) §1.5, §3.6, §4.1, §5 & Brief `H24-T4` / `H24-T5` · [WAVE-28-MANIFEST.md](./WAVE-28-MANIFEST.md).
- **Zero-Drift & Budget Invariants:** Strictly **`52 -> 52` unchanged `WorkerRequest` variants** (additive `caseRotor?` on `HorologyFitsRequestParams` at `protocol.ts:1080` & `HorologyFitsPayload` at `L1162` via existing `EVALUATE_HOROLOGY_FITS` at `L1705`), **`0` edits to `main.ts`, `cad-client.ts`, or `viewport/**`**, **`0` extra WebGL draw calls**, Single-Side Worker Guard (`0` runtime `@sjcad/horology` imports in `packages/app/src/ui/`), **strictly preserve `const isChrono = kind === 'chronometry-bench';` verbatim at `horology-panel.ts:411`** (`w25-horology-chronometry.test.ts:110`!), **`0.0000%` drift across ALL `30/30` historical golden dirs `01`–`30`**, **`P-18 <= 490,000 B` Target** (Stretch `<= 488,500 B` / Hard Cap `<= 495,000 B`, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,900 B`, `shop-catalogs-v1.json <= 1,260,000 B`, **`P-01 <= 380 ms` Target / `<= 410 ms` Watch**, **`P-11 <= 0.90 ms` Target / `<= 1.00 ms` Watch**), mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB), and all `21` `HOT_RAYCAST_METHODS` + `W25-R4`/`W26-R4`/`W27-R4` AST soundness proofs preserved.
- **70% Context Valve:** Split cleanly into Sub-Phase `28B-a` (barrel, `112` shards, Worker, UI, catalogs/`OR-14`/`OR-18`, unit tests) and Sub-Phase `28B-b` (Playwright E2E `58 -> 59`, `hover-help.spec.ts`, Layer 2 Script `31` `131 -> 135` + `4/4 PROVED_FAIL`) if context approaches `70%`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w28-track-c` on `feat/wave-28-track-c` off post-28A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 23 files + 1 new golden directory):**
  - `packages/horology/src/index.ts` *(append `export * from './sealing/index.js';` & `export * from './winding/index.js';` right after `L91`)*
  - `packages/horology/stryker.config.json` *(`L24`; HOLD `L29` `"break": 59`!)*
  - `scripts/run-mutation-summary.mjs` *(`L126-127`)*
  - `.github/workflows/mutation.yml` *(`L1, L12, L441-445, L699`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L519-520, 616, 705, 736, 747, 754, 795-802, 933, 1551, 1554, 1557, 1613-1616`)*
  - `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/horology-panel.ts`, `packages/app/src/styles.css`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/public/knowledge/hover-help-v1.json`
  - `packages/app/tests/w27-machinery-mechanisms-bench.test.ts` *(`L146` ONLY)*, `packages/app/tests/w28-horology-case-rotor-bench.test.ts` *(`[NEW]`)*, `packages/app/tests/manual-science-audit.test.ts` *(`L386, L389` + test `#27`)*
  - `docs/manual/05-horology-gears-fits-and-kinematics.md`, `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`, `docs/manual/README.md`, `docs/manual/formula-registry.json`
  - `packages/app/e2e/hover-help.spec.ts` *(`L208-213`)*, `packages/app/e2e/w28-horology-case-rotor-bench.spec.ts` *(`[NEW]`)*
  - `packages/app/handson/scripts/31-w28-horology-case-rotor-bench.handson.ts` *(`[NEW]`)*, `docs/handson/scripts/31-w28-horology-case-rotor-bench.md` *(`[NEW]`)*, `docs/handson/goldens/31-w28-horology-case-rotor-bench/` *(`[NEW]` `31-01..31-04`)*
  - `docs/handoffs/sessions/2026-12-13-wave-28-track-c.md` *(`[NEW]`)*
- **Forbidden:** `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/kernel/src/**`, `scripts/run-lint.mjs`, `docs/handson/goldens/01-*`..`30-*`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `wasm/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, `CHANGELOG.md`, `package.json` version bumps).

## Goal

Based on the context above, integrate Option D `@sjcad/horology` Watch-Case O-Ring Gland Sealing & Automatic Winding Rotor / Magic-Lever Bench end-to-end across `@sjcad/horology`, `Q-01` (`110 -> 112` shards), `@sjcad/app` Worker (`52 -> 52` RPCs) & contextual zero-drift `HorologyPanel`, `OR-14` (`740 -> 750` / `33`), `OR-18` (`79 -> 81` `EQ-*`, `"1.17.0"`, `27/27`), Playwright E2E (`58 -> 59`), and Layer 2 Script `31` (`131 -> 135`, `4/4 PROVED_FAIL`, `30/30` historical dirs untouched), landing App JS `<= 490,000 B` Target (`<= 495,000 B` Hard Cap), `shop-catalogs-v1.json <= 1,260,000 B`, `P-01 <= 380 ms`, and `P-11 <= 0.90 ms` Target / `<= 1.00 ms` Watch.

## Technical Specification

### Sub-Phase `28B-a` — Root Barrel, `112`-Shard `Q-01`, `OR-18` Manual Sync, Worker (`52 -> 52`), Contextual Zero-Drift `HorologyPanel`, `OR-14` (`750`/`33`), Two-Pass Refresh & Unit Tests

1. **Root Barrel (`0` `TS2308`):** Append `export * from './sealing/index.js';` and `export * from './winding/index.js';` right after `packages/horology/src/index.ts:91` (`0` `TS2308` collisions across all `366` symbols).
2. **`Q-01` `110 -> 112`-Shard Matrix Alignment (`106 -> 108` Ph. 2A modules, `123 -> 125` total mutated files, `19` split files unchanged):**
   - `packages/horology/stryker.config.json` (`L24`): append `"src/sealing/case-oring-gland.ts"` and `"src/winding/automatic-rotor-and-magic-lever.ts"` (HOLD `L29` `"break": 59`!).
   - `scripts/run-mutation-summary.mjs` (`L126-127`): append `'horology-case-oring-gland'`, `'horology-automatic-rotor'` right after `'horology-chronometry-escapement'`.
   - `.github/workflows/mutation.yml` (`L1, L12, L441-445, L699`): append `horology-case-oring-gland` and `horology-automatic-rotor` matrix entries matching `@sjcad/horology` schema and update `110 -> 112` header/dispatch/merge counts (preserving Track A's `shard-meta.json` POSIX timer step!).
   - `packages/kernel/tests/w11-group-q-tools.test.ts` (`L519-520, 616, 705, 736, 747, 754, 795-802, 933, 1551, 1554, 1557, 1613-1616`): add both new horology shard IDs + exact object assertions and update `106 -> 108` Ph. 2A modules / `110 -> 112` shards / `123 -> 125` mutated files while preserving `L934` `splitFileCount === 19`, `60 / 50 / 45 / 59 / 64 / 47` floors, `shardStats` tests, and `10` `LINT_GROUPS`.
3. **Off-Thread Worker (`52 -> 52` RPCs, `0` `main.ts`/`cad-client.ts`/`viewport/**` Edits):**
   - In `packages/app/src/worker/protocol.ts`: add `HorologyCaseRotorRequestParams` & `HorologyCaseRotorPayload` (`R31` §3.4) and optional `readonly caseRotor?: HorologyCaseRotorRequestParams | undefined;` on `HorologyFitsRequestParams` (`L1080`) and optional `readonly caseRotor?: HorologyCaseRotorPayload | undefined;` on `HorologyFitsPayload` (`L1162`) — strictly **`52 -> 52`** unchanged `WorkerRequest` variants (`L1503-1774`).
   - In `packages/app/src/worker/cad.worker.ts`: add `evaluateHorologyCaseRotorForWorker()` right after `L5203` reading presets from `requireWorkerPresets().horologyCaseRotorPresets` and calling `evaluateCaseRotorWorkbench()`, wire into `handleEvaluateHorologyFits()` (`L5255`) when `params.caseRotor?.enabled`, returning deterministic `K-08 3×` payload (`0` OCCT calls, `P-13 = 0`, `0` WebGL draw calls).
4. **Contextual Zero-Drift `HorologyPanel` (`packages/app/src/ui/horology-panel.ts` & `packages/app/src/styles.css`):**
   - Extend `HorologyPartSelectKind` (`L67`) with `'case-rotor-bench'`; add pure `validateHorologyCaseRotorInput()` & `formatCaseRotorSummary()` and call `validateHorologyCaseRotorInput` from `validateHorologyFitsInput` (`L160-178`) when `params.caseRotor?.enabled` so `main.ts:2692` validates with `0` edits!
   - **CRITICAL GUARD:** Preserve exact line `const isChrono = kind === 'chronometry-bench';` verbatim at `L411` (`w25-horology-chronometry.test.ts:110`!) and add `const isCaseRotor = kind === 'case-rotor-bench';` right below it; disable `#buildPartBtn` (`L415, L435`) when `isChrono || isCaseRotor`.
   - Mount `[hidden]` `this.#caseRotorControlsEl` (`data-testid="horo-case-rotor-controls"`, `hidden = true`, `style.display = 'none'`) right after `this.#chronoControlsEl` (`L471`), with optional `.horo-case-rotor-controls[hidden]` helper alongside `styles.css:3759-3780` (`0.0000%` drift on `01`–`30`!).
   - Sync BOTH `horo-case-cord-dia-mm` and `horo-case-ext-gap-mm` inside `#syncUnit` (`L570-587`, guaranteeing **`0.000 µm` `mm`/`µm`/`in` round-trip parity!**).
   - Render `f.caseRotor` status (`data-testid="horo-case-rotor-status"`, displaying `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER` & pass/fail state) and Markdown preview (`data-testid="horo-case-rotor-sheet-preview"`) inside `render()` (`L713`); enforce Single-Side Worker Guard (`0` runtime `@sjcad/horology` imports — `type`-only!).
5. **Catalogs, `OR-14` (`740 -> 750` / `33`) & Mandatory Two-Pass Refresh (`e953436` Discipline):**
   - In `packages/app/public/knowledge/shop-catalogs-v1.json`: append `{ value: 'case-rotor-bench', label: 'Case O-Ring Sealing & Automatic Rotor Bench' }` to `uiSelectOptions['horo-part-kind']`, add `6` new `uiSelectOptions` arrays (`horo-case-rotor-preset`, `horo-case-seal-orientation`, `horo-case-elastomer`, `horo-rotor-alloy`, `horo-rotor-mechanism`, `horo-rotor-bearing`) + `workerPresets.horologyCaseRotorPresets` (`+0 B` prod JS), and run mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` (`chunkCopyBlocksMain`/`chunkCopyBlocksWorker` ONLY, `0` rogue/unused/dead/OOB, `shop-catalogs-v1.json <= 1,260,000 B`, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`, `W25-R4..W27-R4` intact).
   - In `packages/app/public/knowledge/hover-help-v1.json`: insert the `10` lexicographic `OR-14` entries (`horo-case-cord-dia-mm`, `horo-case-depth-m`, `horo-case-elastomer`, `horo-case-ext-gap-mm`, `horo-case-rotor-preset`, `horo-case-seal-orientation`, `horo-eval-case-rotor-btn`, `horo-rotor-alloy`, `horo-rotor-bearing`, `horo-rotor-mechanism`, `category: "Horology"`, `740 -> 750` / `33` prefixes, `0` collisions, **`0` `M*` jargon**!).
   - Relax `packages/app/tests/w27-machinery-mechanisms-bench.test.ts:146` (`toBeGreaterThanOrEqual(740)`) and create `packages/app/tests/w28-horology-case-rotor-bench.test.ts` locking `750/33`, `52 -> 52` RPCs, Single-Side Worker Guard, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `w25-horology-chronometry.test.ts:110` intact, `0.000 µm` `mm`/`µm`/`in` parity on `horo-case-cord-dia-mm` & `horo-case-ext-gap-mm`, verbatim `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`, and full Worker round-trip across all `5` presets (`K-08 3×`, `P-13 = 0`).
6. **`OR-18` Platform & Science Manual Sync (`79 -> 81` `EQ-*`, `"1.17.0"`, `26 -> 27` Audit Tests, `+0 B` `P-18`):**
   - Append Section `## 7` (`EQ-HORO-012`, `EQ-HORO-013`, `Trap H7`–`Trap H12`) to `docs/manual/05-horology-gears-fits-and-kinematics.md` right after `L156` and cross-link in `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` & `docs/manual/README.md`.
   - Bump `docs/manual/formula-registry.json` (`L3` `"platformVersion": "1.17.0"`, **strictly preserving `L4` `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`**) and append `EQ-HORO-012` & `EQ-HORO-013` (`79 -> 81`).
   - Update `packages/app/tests/manual-science-audit.test.ts` (`L386` `'1.17.0'`, `L389` `81`) and add test `#27` executing `EQ-HORO-012` & `EQ-HORO-013` live across Ref 1/2, `Trap H7`–`Trap H12`, Hamilton Reconciliations `#1`–`#4`, `wrist-28k8` barrel coupling, and `K-08 3×` determinism.

### Sub-Phase `28B-b` — Playwright E2E (`58 -> 59`), `hover-help.spec.ts` & Layer 2 Script `31` (`131 -> 135`, `4/4 PROVED_FAIL`, `30/30` Historical Dirs Untouched!)

1. **Playwright E2E (`58 -> 59`):**
   - Update `packages/app/e2e/hover-help.spec.ts:208-213` to also select `horo-part-kind = 'case-rotor-bench'`, verify `horo-case-rotor-controls` visible, check hover-help coverage, and reset to `'watch-wheel'` (`750/33`, `0` orphans).
   - Add `packages/app/e2e/w28-horology-case-rotor-bench.spec.ts` verifying `HorologyPanel` -> `horo-case-rotor-controls` hidden on `'watch-wheel'` -> `'case-rotor-bench'` -> `dive-200m-magic-lever` PASS (`30-atm-300m-plus`, `SF_wind = 2.73`, disclaimer visible) -> `0.000 µm` `mm -> in -> µm -> mm` parity on `horo-case-cord-dia-mm` & `horo-case-ext-gap-mm` -> `Trap H9` (`nbr-60a`, `0.25 mm`, `300 m`) + `Trap H11` (`brass-c360`, `sleeve-bushing`, `bidirectional-reverser`) proving red FAIL banner -> reset `'watch-wheel'` hiding controls + `E-01` offline SW (`0` console/page/WebGL errors).
2. **Layer 2 Script `31` (`131 -> 135`):**
   - Add `packages/app/handson/scripts/31-w28-horology-case-rotor-bench.handson.ts`, `docs/handson/scripts/31-w28-horology-case-rotor-bench.md`, and atomic goldens `docs/handson/goldens/31-w28-horology-case-rotor-bench/` (`4` steps `31-01..31-04` per `R31` §5; atomic commit `golden(31-w28-horology-case-rotor-bench): approve 31-01..31-04`).
   - Prove **`4/4 PROVED_FAIL`** via `npm run test:handson:prove-failure -- --script=31`, `0` `window.__*` hooks, `maxDiff <= 0.50%`, and **ALL `30/30` historical golden dirs `01`–`30` `100%` untouched (`0.0000%` drift)**.

## Non-Goals

- Do not edit `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `scripts/run-lint.mjs`, or any historical golden directory `01`–`30`.
- Do not perform the `1.16.0 -> 1.17.0` package version bump or update Coordinator-Only Stage Close docs (`CURRENT-STATE.md`, `SCORECARD.md`, `CHANGELOG.md`, `MASTER-ROADMAP.md`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-13-wave-28-track-c.md`:

```bash
npm run verify
npm run test:coverage
npm run manual:audit && npm run manual:build
/usr/bin/time -v npm run lint  # confirm 10 groups < 10.80 s warm, 616 files, 0 warnings
npx vitest run packages/app/tests/w28-horology-case-rotor-bench.test.ts packages/app/tests/w25-horology-chronometry.test.ts packages/app/tests/w27-machinery-mechanisms-bench.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/kernel/tests/w11-group-q-tools.test.ts packages/kernel/tests/boundaries.test.ts
node scripts/check-bundle-size.mjs  # <= 490,000 B Target (<= 495,000 B Hard), 4,633,543 B +0 B WASM, sw.js <= 2,900 B
# Independent C libbrotlienc.so.1 check + shop-catalogs-v1.json <= 1,260,000 B + 0 rogue/unused/dead/OOB + 0 _B[ in 21 HOT_RAYCAST_METHODS + P-01 <= 380 ms & P-11 <= 0.90 ms Target / <= 1.00 ms Watch
# Local Stryker on both new @sjcad/horology shards (>= 78% kill rate, 0 RuntimeErrors):
npx --workspace=@sjcad/horology stryker run --mutate "src/sealing/case-oring-gland.ts" --concurrency 4
npx --workspace=@sjcad/horology stryker run --mutate "src/winding/automatic-rotor-and-magic-lever.ts" --concurrency 4
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
npm run test:handson:prove-failure -- --script=31
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # ONLY 31-w28-horology-case-rotor-bench/*!
git diff --name-only origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/  # must be empty!
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H24-T4` + `H24-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Full-Stack, `Q-01` & `OR-14`/`OR-18` Pass (`H24-T4`):** `npm run verify` passes (`59/59` E2E, `0` warnings, `Q-04 < 10.80 s` across `10` groups / `616` files), `112` `Q-01` shards (`108` Ph. 2A modules, `125` mutated files, `19` split files, `60/50/45/59/64/47` floors, both new horology shards `>= 78%` local Stryker / `0` `RuntimeError`s), `52 -> 52` RPCs with `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, Single-Side Worker Guard clean, `w25-horology-chronometry.test.ts:110` intact, `OR-14 = 750` / `33`, `OR-18` `manual:audit` `27/27` (`81` `EQ-*`, `"1.17.0"`, preserved `"adr"`, zero-CDN `dist/manual.html`), and `P-18 <= 490,000 B` Target (`<= 495,000 B` Hard Cap, `4,633,543 B` `+0 B` WASM, `shop-catalogs-v1.json <= 1,260,000 B`, `P-01 <= 380 ms`, `P-11 <= 0.90 ms` Target / `<= 1.00 ms` Watch, `0` `_B[` in `21` hot methods, two-pass catalog clean).
2. **Metrology & Layer 2 Zero-Drift Pass (`H24-T5` + `H24-T4`):** `0.000 µm` `mm`/`µm`/`in` parity verified on `horo-case-cord-dia-mm` & `horo-case-ext-gap-mm`, `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER` rendered verbatim, `K-08 3×` deterministic across all `5` presets, Layer 2 passes `135/135` (`31/31` scripts, `maxDiff <= 0.50%`), Script `31` proves `4/4 PROVED_FAIL`, `0` `window.__*` hooks, and all `30/30` historical golden dirs (`01`–`30`) are `100%` untouched.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H24-T4`/`H24-T5` METROLOGY & CONVERSION CERTIFIED PASS are recorded on the PR.
