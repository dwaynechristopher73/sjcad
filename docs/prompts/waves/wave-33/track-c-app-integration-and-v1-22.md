# Wave 33 Phase 33B — Track C (`W33-APP-INTEGRATION-AND-V1-22`, `feat/wave-33-track-c`) — Root Barrel & `121 -> 123`-Shard `Q-01`, `52 -> 52` Worker RPCs (`0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`), Contextual Zero-Drift `HorologyPanel` UI, `OR-14` (`787 -> 797` / `33`), `OR-18` (`89 -> 91`, `"1.22.0"`), E2E (`63 -> 64` / `41 -> 42` Specs) & Layer 2 Script `36` (`151 -> 155`)

## Context

- **Role:** `@washington` / `@continental-builder` (Phase 33B Sole Integrator — branched off post-Phase-33A `main` AFTER Stage 0A, Track A, and Track B have all merged).
- **Authority:** [ADR 045](../../../decisions/045-wave-33-v1-22-architecture.md) §4 · [R36](../../../research/R36-wave-33-v1-22-scope.md) §2.3, §3.1, §3.5, §5 · [A29](../../../analysis/A29-wave-33-p18-headroom-and-v1-22-metrology.md) §1.6, §3.4, §4, §5 & Brief `H29-T4` / `H29-T5` · [WAVE-33-MANIFEST.md](./WAVE-33-MANIFEST.md).
- **Zero-Drift & Budget Invariants:** Strictly **`52 -> 52` unchanged `WorkerRequest` variants** (`protocol.ts:1877-2148`, additive optional `complications?` on `EVALUATE_HOROLOGY_FITS:2079` / `HOROLOGY_FITS_EVALUATED:2379`), **`0` edits to `main.ts`, `cad-client.ts`, `viewport/**`, or `styles.css`** (`0` extra WebGL draw calls, `0` OCCT calls `P-13 = 0`), Single-Side Worker Guard (`0` runtime `@sjcad/horology` imports in `horology-panel.ts`), **strictly preserve `isChrono` (`horology-panel.ts:541, 737`) and `isCaseRotor` (`L542, 738`) verbatim** (`w25-horology-chronometry.test.ts:110`, `w28-horology-case-rotor-bench.test.ts:109-110`), **`0.0000%` drift across ALL `35/35` historical golden dirs `01`–`35`**, **`P-18 <= 488,500 B` Stretch / `<= 490,000 B` Target** (Hard Cap `<= 495,000 B`, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,850 B`, Option 2 role-pruned `shop-catalogs-main-v1.json <= 650,000 B` & `shop-catalogs-worker-v1.json <= 1,150,000 B` with `0` empty-string derefs, canonical source `<= 1,550,000 B`, **`P-01 <= 360 ms` Stretch / `<= 380 ms` Target**, **`P-11` dual-backend PASS**), mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue/unused/dead/OOB), and all `21` `HOT_RAYCAST_METHODS` + `W25-R4`–`W32-R4` AST soundness proofs preserved.
- **70% Context Valve:** Split cleanly into Sub-Phase `33B-a` (barrel, `123` shards, Worker, `HorologyPanel`, catalogs/`OR-14`/`OR-18`, unit tests) and Sub-Phase `33B-b` (Playwright E2E `63 -> 64`, `hover-help.spec.ts`, Layer 2 Script `36` `151 -> 155` + `4/4 PROVED_FAIL`) if context approaches `70%`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w33-track-c` on `feat/wave-33-track-c` off post-33A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 22 files + 1 new golden directory):**
  - `packages/horology/src/index.ts` *(append `export * from './complications/index.js';` right after `L93`)*
  - `packages/horology/stryker.config.json` *(append right after `L26`; HOLD `L31` `"break": 65`!)*
  - `scripts/run-mutation-summary.mjs` *(append right after `L132` `'horology-automatic-rotor'`)*
  - `.github/workflows/mutation.yml` *(`L1, L12, L471-475 [append right after L475], L766`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L536-537, 633, 732, 768, 779, 786, 981, 1834, 1837-1840, 1896-1899`)*
  - `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/horology-panel.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/public/knowledge/hover-help-v1.json`
  - `packages/app/tests/w32-leather-closures-handle-anchor.test.ts` *(`L176` ONLY: relax `toHaveLength(787)` -> `toBeGreaterThanOrEqual(787)`)*, `packages/app/tests/w33-horology-complications-bench.test.ts` *(`[NEW]`)*, `packages/app/tests/manual-science-audit.test.ts` *(`L481, L485` + test `#32`)*
  - `docs/manual/05-horology-gears-fits-and-kinematics.md`, `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`, `docs/manual/README.md`, `docs/manual/formula-registry.json`
  - `packages/app/e2e/hover-help.spec.ts` *(`L222-228`)*, `packages/app/e2e/w33-horology-complications-bench.spec.ts` *(`[NEW]`)*
  - `packages/app/handson/scripts/36-w33-horology-complications-bench.handson.ts` *(`[NEW]`)*, `docs/handson/scripts/36-w33-horology-complications-bench.md` *(`[NEW]`)*, `docs/handson/goldens/36-w33-horology-complications-bench/` *(`[NEW]` `36-01..36-04`)*
  - `docs/handoffs/sessions/2026-12-16-wave-33-track-c.md` *(`[NEW]`)*
- **Forbidden:** `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `packages/app/pwa-sw-plugin.ts`, `packages/kernel/src/**`, `scripts/run-lint.mjs`, `docs/handson/goldens/01-*`..`35-*`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `wasm/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, `CHANGELOG.md`, `package.json` version bumps).

## Goal

Based on the context above, integrate Option D `@sjcad/horology` `HG-3` Mechanical Chronograph (`EQ-HORO-014`) & Calendar Jumper-Spring / Quickset Danger-Zone (`EQ-HORO-015`) end-to-end across `@sjcad/horology`, `Q-01` (`121 -> 123` shards), `@sjcad/app` Worker (`52 -> 52` RPCs) & contextual zero-drift `HorologyPanel`, `OR-14` (`787 -> 797` / `33`), `OR-18` (`89 -> 91` `EQ-*`, `"1.22.0"`, `32/32`), Playwright E2E (`63 -> 64` / `41 -> 42` specs), and Layer 2 Script `36` (`151 -> 155`, `4/4 PROVED_FAIL`, `35/35` historical dirs untouched), landing App JS `<= 488,500 B` Stretch / `<= 490,000 B` Target (`<= 495,000 B` Hard Cap), `shop-catalogs-main-v1.json <= 650,000 B`, `shop-catalogs-worker-v1.json <= 1,150,000 B`, `P-01 <= 360 ms` Stretch (`<= 380 ms` Target), and `P-11` dual-backend PASS.

## Technical Specification

### Sub-Phase `33B-a` — Root Barrel, `123`-Shard `Q-01`, `OR-18` Manual Sync, Worker (`52 -> 52`), Contextual Zero-Drift `HorologyPanel`, `OR-14` (`797`/`33`), Two-Pass Refresh & Unit Tests

1. **Root Barrel (`0` `TS2308`):** Append `export * from './complications/index.js';` right after `packages/horology/src/index.ts:93` (`0` `TS2308` collisions across all `414` root-barreled / `427` all-src symbols).
2. **`Q-01` `121 -> 123`-Shard Matrix Alignment (`116 -> 118` Ph. 2A modules, `133 -> 135` total mutated files, `20` split files preserved):**
   - `packages/horology/stryker.config.json` (`L26`): append `"src/complications/chronograph-mechanics.ts"` and `"src/complications/calendar-jumper-quickset.ts"` (**HOLD `L31` `"break": 65`!**).
   - `scripts/run-mutation-summary.mjs` (`L132`): append `'horology-complications-chronograph'`, `'horology-complications-calendar'` right after `'horology-automatic-rotor'`.
   - `.github/workflows/mutation.yml` (`L1, L12, L471-475, L766`): append `horology-complications-chronograph` and `horology-complications-calendar` matrix entries right after `horology-automatic-rotor` (`L475`) and update `121 -> 123` header/dispatch/merge counts (preserving the `shard-meta.json` POSIX timer step!).
   - `packages/kernel/tests/w11-group-q-tools.test.ts` (`L536-537, 633, 732, 768, 779, 786, 981, 1834, 1837-1840, 1896-1899`): append both new horology shard IDs right after `'horology-automatic-rotor'` and update `116 -> 118` Ph. 2A modules / `121 -> 123` shards / `133 -> 135` mutated files (`buildComplete121ShardInputs -> buildComplete123ShardInputs`) while preserving `20` split files, `60 / 50 / 48 / 65 / 67 / 49` floors, `shardStats` tests, and Track A's `11` `LINT_GROUPS`.
3. **Off-Thread Worker (`52 -> 52` RPCs, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`):**
   - In `packages/app/src/worker/protocol.ts`: add `HorologyComplicationsRequestParams` & `HorologyComplicationsPayload` right after `HorologyCaseRotorPayload` (`L1349`), and add strictly optional `complications?` on `HorologyFitsRequestParams` (`L1364`) & `HorologyFitsPayload` (`L1447`) on existing `EVALUATE_HOROLOGY_FITS` (`L2079`) -> `HOROLOGY_FITS_EVALUATED` (`L2379`) — strictly **`52 -> 52`** unchanged `WorkerRequest` variants (`L1877-2148`).
   - In `packages/app/src/worker/cad.worker.ts`: add `export function evaluateHorologyComplicationsForWorker(req, presetOverride?)` right after `evaluateHorologyCaseRotorForWorker` (`L5666`), loading presets from `requireWorkerPresets().horologyComplicationsPresets` (`L8227`) (so Rollup tree-shakes `COMPLICATIONS_WORKBENCH_PRESETS` out of the worker bundle -> `+0 B`!), invoking `buildHorologyComplicationsWorkbench(...)`, and wiring `const complications = params.complications?.enabled ? evaluateHorologyComplicationsForWorker(params.complications) : undefined;` inside `handleEvaluateHorologyFits` right after `L5721` -> **`0` OCCT calls (`P-13 = 0`)**, `0` extra WebGL draw calls.
4. **Contextual Zero-Drift `HorologyPanel` (`packages/app/src/ui/horology-panel.ts`, `0` `styles.css` Edits):**
   - **CRITICAL GUARD (`w25-horology-chronometry.test.ts:110`, `w28-horology-case-rotor-bench.test.ts:109-110`):** Preserve verbatim `const isChrono = kind === 'chronometry-bench';` (`L541`, `L737`) AND `const isCaseRotor = kind === 'case-rotor-bench';` (`L542`, `L738`)! Append `const isComplications = kind === 'complications-bench';` right after `L542` and `L738`, extending `HorologyPartSelectKind` (`L76`) and `validateHorologyFitsInput` (`L188`).
   - Mount `[hidden]` `this.#complicationsControlsEl` (`createFieldGroup('mach-pane', 'horo-complications-controls', ...)`, `.hidden = true`, `.style.display = 'none'`, reusing `.mach-pane[hidden]` at `styles.css:3602` -> **`0` `styles.css` edits!**) right after `this.#caseRotorControlsEl` (`L515` & `L586`), hosting all `10` interactive controls from `R36` §3.5 (`horo-comp-preset`, `horo-comp-clutch-kind`, `horo-comp-calendar-drive`, `horo-comp-spring-alloy`, `horo-comp-heart-rmin-mm` [`1.10`], `horo-comp-heart-rmax-mm` [`2.60`], `horo-comp-jumper-len-mm` [`9.00`], `horo-comp-hammer-force-n` [`1.50`], `horo-comp-quickset-hour` [`6.0`], `horo-eval-complications-btn`) plus `horo-comp-status` & `horo-comp-sheet-preview` (`.horo-sheet-pre` `styles.css:3768`) -> **`0.0000%` drift across ALL `35/35` historical golden dirs `01`–`35`**.
   - Sync all `3` linear `mm` inputs (`horo-comp-heart-rmin-mm`, `horo-comp-heart-rmax-mm`, `horo-comp-jumper-len-mm`) via `syncUnitFieldGroup` (`L688-702`) for **`0.000 µm` `mm`/`µm`/`in` round-trip parity**, add `evalComplicationsBtn` to `busyBtns` (`L653`), render `f.complications` right after `L855` & reset after `L861`, and enforce Single-Side Worker Guard (`0` runtime `@sjcad/horology` imports — `type`-only!).
5. **Catalogs, `OR-14` (`787 -> 797` / `33`), Test Sync & Mandatory Two-Pass Refresh:**
   - In `packages/app/public/knowledge/shop-catalogs-v1.json`: append `{ value: 'complications-bench', label: 'Chronograph & Calendar Complications Bench' }` to `uiSelectOptions['horo-part-kind']`, add `4` `uiSelectOptions` (`horo-comp-preset`, `horo-comp-clutch-kind`, `horo-comp-calendar-drive`, `horo-comp-spring-alloy`) + `workerPresets.horologyComplicationsPresets` (`+0 B` prod JS), and run mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` (`chunkCopyBlocksMain`/`chunkCopyBlocksWorker` ONLY, Option 2 `0` empty-string derefs, `0` rogue/unused/dead/OOB, `dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B`, `dist/knowledge/shop-catalogs-worker-v1.json <= 1,150,000 B`, canonical source `<= 1,550,000 B`, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`, `W25-R4..W32-R4` intact).
   - In `packages/app/public/knowledge/hover-help-v1.json`: insert the `10` lexicographic `OR-14` entries (`horo-comp-calendar-drive`, `horo-comp-clutch-kind`, `horo-comp-hammer-force-n`, `horo-comp-heart-rmax-mm`, `horo-comp-heart-rmin-mm`, `horo-comp-jumper-len-mm`, `horo-comp-preset`, `horo-comp-quickset-hour`, `horo-comp-spring-alloy`, `horo-eval-complications-btn`, `category: "Horology"`, `787 -> 797` / `33` prefixes, `0` collisions, **`0` `M*` jargon**!).
   - Relax `packages/app/tests/w32-leather-closures-handle-anchor.test.ts:176` (`expect(entryKeys).toHaveLength(787)` -> `expect(entryKeys.length).toBeGreaterThanOrEqual(787)`), and create `packages/app/tests/w33-horology-complications-bench.test.ts` locking `797/33`, `52 -> 52` RPCs, Single-Side Worker Guard, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `horology-panel.ts:541-542` `isChrono`/`isCaseRotor` intact, `0.000 µm` `mm`/`µm`/`in` parity on all `3` linear inputs, 1:1 `horology` SVG (`14.8000 × 5.6000 mm` & `26.0500 × 26.0500 mm` `<= 1e-4 mm`) & AC1015 DXF (`auditDxf` `0` errors), `reference-default` vs `owner-measured`, and full Worker round-trip across all `3` modes (`K-08 3×`, `P-13 = 0`).
6. **`OR-18` Platform & Science Manual Sync (`89 -> 91` `EQ-*`, `"1.22.0"`, `31 -> 32` Audit Tests, `+0 B` `P-18`):**
   - Append Section `## 8` (`### 8.1` `EQ-HORO-014` & `### 8.2` `EQ-HORO-015`, `Trap H13`–`Trap H18`) to `docs/manual/05-horology-gears-fits-and-kinematics.md` right after `L192`, add troubleshooting rows in `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` right after `L90`, and update `docs/manual/README.md`.
   - Bump `docs/manual/formula-registry.json` (`L3` `"platformVersion": "1.22.0"`, **strictly preserving `L4` `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`**) and append `EQ-HORO-014` & `EQ-HORO-015` (`89 -> 91`).
   - Update `packages/app/tests/manual-science-audit.test.ts` (`L481` `'1.22.0'`, `L485` `91`) and add test `#32` executing `EQ-HORO-014` & `EQ-HORO-015` live across `BaseH1`–`BaseH2-snail`, `Trap H13`–`Trap H18`, Reconciliations `#1`–`#3`, and `K-08 3×` determinism.

### Sub-Phase `33B-b` — Playwright E2E (`63 -> 64` / `41 -> 42` Specs), `hover-help.spec.ts` & Layer 2 Script `36` (`151 -> 155`, `4/4 PROVED_FAIL`, `35/35` Historical Dirs Untouched!)

1. **Playwright E2E (`63 -> 64` / `41 -> 42` `.spec.ts`):**
   - Update `packages/app/e2e/hover-help.spec.ts:222-228` right before the `'watch-wheel'` reset (`L225`): select `horo-part-kind = 'complications-bench'`, assert `horo-complications-controls` visible, run `await check('panel:horo-tab-gears:complications')`, then after `L227` assert `horo-complications-controls` hidden (`797/33`, `0` orphans).
   - Add `packages/app/e2e/w33-horology-complications-bench.spec.ts` verifying `HorologyPanel` -> `horo-complications-controls` hidden on `'watch-wheel'` -> `'complications-bench'` -> nominal `BaseH1`/`BaseH2` Full Complications Workbench PASS -> `0.000 µm` `mm -> in -> µm -> mm` parity on all `3` linear inputs (`1.10`, `2.60`, `9.00`) -> `Trap H15a` dry heart-cam near-180° self-lock FAIL & `Trap H17a` `22:30` quickset danger-zone jam FAIL -> `'snail-instantaneous-date'` PASS -> reset `'watch-wheel'` hiding controls + `E-01` offline SW (`0` console/page/WebGL errors).
2. **Layer 2 Script `36` (`151 -> 155`):**
   - Add `packages/app/handson/scripts/36-w33-horology-complications-bench.handson.ts`, `docs/handson/scripts/36-w33-horology-complications-bench.md`, and atomic goldens `docs/handson/goldens/36-w33-horology-complications-bench/` (`4` steps `36-01..36-04` per `R36` §5.2; atomic commit `golden(36-w33-horology-complications-bench): approve 36-01..36-04`).
   - Prove **`4/4 PROVED_FAIL`** via `npm run test:handson:prove-failure -- --script=36`, `0` `window.__*` hooks, `maxDiff <= 0.50%`, and **ALL `35/35` historical golden dirs `01`–`35` `100%` untouched (`0.0000%` drift)**.

## Non-Goals

- Do not edit `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `packages/app/pwa-sw-plugin.ts`, `scripts/run-lint.mjs`, or any historical golden directory `01`–`35`.
- Do not perform the `1.21.0 -> 1.22.0` package version bump or update Coordinator-Only Stage Close docs (`CURRENT-STATE.md`, `SCORECARD.md`, `CHANGELOG.md`, `MASTER-ROADMAP.md`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-16-wave-33-track-c.md`:

```bash
npm run verify
npm run test:coverage
npm run manual:audit && npm run manual:build
/usr/bin/time -v npm run lint  # confirm 11 groups < 10.60 s watch / < 10.80 s warm, 656 files, 0 warnings
npx vitest run packages/app/tests/w33-horology-complications-bench.test.ts packages/app/tests/w25-horology-chronometry.test.ts packages/app/tests/w28-horology-case-rotor-bench.test.ts packages/app/tests/w32-leather-closures-handle-anchor.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/kernel/tests/w11-group-q-tools.test.ts packages/kernel/tests/boundaries.test.ts
node scripts/check-bundle-size.mjs  # <= 488,500 B Stretch / <= 490,000 B Target (<= 495,000 B Hard), 4,633,543 B +0 B WASM, sw.js <= 2,850 B
# Independent C libbrotlienc.so.1 check + Option 2 shop-catalogs-main-v1.json <= 650 KB + shop-catalogs-worker-v1.json <= 1,150 KB (0 empty-string derefs) + 0 rogue/unused/dead/OOB + 0 _B[ in 21 HOT_RAYCAST_METHODS + P-01 <= 360 ms Stretch (<= 380 ms Target) & P-11 dual-backend PASS
# Local Stryker on both new @sjcad/horology shards (>= 80% kill rate, 0 RuntimeErrors):
npx --workspace=@sjcad/horology stryker run --mutate "src/complications/chronograph-mechanics.ts" --concurrency 4
npx --workspace=@sjcad/horology stryker run --mutate "src/complications/calendar-jumper-quickset.ts" --concurrency 4
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
npm run test:handson:prove-failure -- --script=36
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # ONLY 36-w33-horology-complications-bench/*!
git diff --name-only origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/ packages/app/src/styles.css  # must be empty!
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H29-T4` + `H29-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Full-Stack, `Q-01` & `OR-14`/`OR-18` Pass (`H29-T4`):** `npm run verify` passes (`64/64` E2E across `42` `.spec.ts` files, `0` warnings, `Q-04 < 10.60 s` watch / `< 10.80 s` across `11` groups / `656` files), `123` `Q-01` shards (`118` Ph. 2A modules, `135` mutated files, `20` split files, `60/50/48/65/67/49` floors, both new horology shards `>= 80%` local Stryker / `0` `RuntimeError`s), `52 -> 52` RPCs with `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, Single-Side Worker Guard clean, `horology-panel.ts:541-542` `isChrono`/`isCaseRotor` verbatim guards intact, `OR-14 = 797` / `33`, `OR-18` `manual:audit` `32/32` (`91` `EQ-*`, `"1.22.0"`, preserved `"adr"`, zero-CDN `dist/manual.html`), and `P-18 <= 488,500 B` Stretch / `<= 490,000 B` Target (`<= 495,000 B` Hard Cap, `4,633,543 B` `+0 B` WASM, Option 2 `main <= 650 KB` / `worker <= 1,150 KB` / src `<= 1,550 KB`, `P-01 <= 360 ms` Stretch / `<= 380 ms` Target, `P-11` dual-backend PASS, `0` `_B[` in `21` hot methods, two-pass catalog clean).
2. **Metrology & Layer 2 Zero-Drift Pass (`H29-T5` + `H29-T4`):** `0.000 µm` `mm`/`µm`/`in` parity verified on all `3` linear inputs (`horo-comp-heart-rmin-mm`, `horo-comp-heart-rmax-mm`, `horo-comp-jumper-len-mm`), 1:1 `horology` SVG (`14.8000 × 5.6000 mm` & `26.0500 × 26.0500 mm` `<= 1e-4 mm`) & AC1015 DXF (`auditDxf` `0` errors) + `reference-default` vs `owner-measured` + `K-08 3×` deterministic across all `3` modes, Layer 2 passes `155/155` (`36/36` scripts, `maxDiff <= 0.50%`), Script `36` proves `4/4 PROVED_FAIL`, `0` `window.__*` hooks, and all `35/35` historical golden dirs (`01`–`35`) are `100%` untouched.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H29-T4`/`H29-T5` CERTIFIED PASS are recorded on the PR.
