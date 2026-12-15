# Wave 31 Phase 31B — Track C (`W31-APP-INTEGRATION-AND-V1-20`, `feat/wave-31-track-c`) — Root Barrel & `117 -> 119`-Shard `Q-01`, `52 -> 52` Worker RPCs (`0` Track C Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`), Contextual Zero-Drift `MachineryPanel` UI, `OR-14` (`767 -> 777` / `33`), `OR-18` (`85 -> 87`, `"1.20.0"`), E2E (`61 -> 62`) & Layer 2 Script `34` (`143 -> 147`)

## Context

- **Role:** `@washington` / `@continental-builder` (Phase 31B Sole Integrator — branched off post-Phase-31A `main` AFTER Stage 0A, Track A, and Track B have all merged).
- **Authority:** [ADR 043](../../../decisions/043-wave-31-v1-20-architecture.md) §4 · [R34](../../../research/R34-wave-31-v1-20-scope.md) §2.3, §3.1, §3.3, §5 · [A27](../../../analysis/A27-wave-31-p18-headroom-and-v1-20-metrology.md) §1.5, §3.4, §4, §5 & Brief `H27-T4` / `H27-T5` · [WAVE-31-MANIFEST.md](./WAVE-31-MANIFEST.md).
- **Zero-Drift & Budget Invariants:** Strictly **`52 -> 52` unchanged `WorkerRequest` variants** (`protocol.ts:1727-2019`, additive `'springs-belleville-bench'` on `HlrSourceKind:865-869` & optional `springs?`/`springsReport?` on `GENERATE_HLR_PREVIEW:1904` / `EXPORT_HLR_OR_SETUP_PACKAGE:1909`), **`0` Track C edits to `main.ts`, `cad-client.ts`, `viewport/**`, or `styles.css`** (`0` extra WebGL draw calls, `0` OCCT calls `P-13 = 0`), Single-Side Worker Guard (`0` runtime `@sjcad/assembly` imports in `machinery-panel.ts`), **strictly preserve `this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';` verbatim at `machinery-panel.ts:583`** (`w27-machinery-mechanisms-bench.test.ts:86-90`!), **`0.0000%` drift across ALL `33/33` historical golden dirs `01`–`33`**, **`P-18 <= 488,500 B` Stretch / `<= 490,000 B` Target** (Hard Cap `<= 495,000 B`, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,850 B`, `shop-catalogs-main-v1.json <= 650,000 B`, `shop-catalogs-worker-v1.json <= 1,050,000 B`, canonical source `<= 1,400,000 B`, **`P-01 <= 360 ms` Stretch / `<= 380 ms` Target**, **`P-11` dual-backend PASS**), mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue/unused/dead/OOB), and all `21` `HOT_RAYCAST_METHODS` + `W25-R4`–`W30-R4` AST soundness proofs preserved.
- **70% Context Valve:** Split cleanly into Sub-Phase `31B-a` (barrel, `119` shards, Worker, `MachineryPanel`, catalogs/`OR-14`/`OR-18`, unit tests) and Sub-Phase `31B-b` (Playwright E2E `61 -> 62`, `hover-help.spec.ts`, Layer 2 Script `34` `143 -> 147` + `4/4 PROVED_FAIL`) if context approaches `70%`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w31-track-c` on `feat/wave-31-track-c` off post-31A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 22 files + 1 new golden directory):**
  - `packages/assembly/src/index.ts` *(append `export * from './springs/index.js';` right after `L97`)*
  - `packages/assembly/stryker.config.json` *(append right after `L25`; HOLD `L30` `"break": 64`!)*
  - `scripts/run-mutation-summary.mjs` *(append right after `L144` `'assembly-mechanisms-joints'`)*
  - `.github/workflows/mutation.yml` *(`L1, L12, L495 [right after assembly-mechanisms-joints L491-495], L741`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L536-537, 633, 736, 763, 774, 781, 976, 1820, 1823, 1826, 1882-1885`)*
  - `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/machinery-panel.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/public/knowledge/hover-help-v1.json`
  - `packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts` *(`L177` ONLY: relax `toHaveLength(767)` -> `toBeGreaterThanOrEqual(767)`)*, `packages/app/tests/w31-assembly-springs-belleville.test.ts` *(`[NEW]`)*, `packages/app/tests/manual-science-audit.test.ts` *(`L444, L448` + test `#30`)*
  - `docs/manual/04-assemblies-machinery-and-sheet-metal.md`, `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`, `docs/manual/README.md`, `docs/manual/formula-registry.json`
  - `packages/app/e2e/hover-help.spec.ts` *(`L192-193`)*, `packages/app/e2e/w31-assembly-springs-belleville.spec.ts` *(`[NEW]`)*
  - `packages/app/handson/scripts/34-w31-assembly-springs-belleville.handson.ts` *(`[NEW]`)*, `docs/handson/scripts/34-w31-assembly-springs-belleville.md` *(`[NEW]`)*, `docs/handson/goldens/34-w31-assembly-springs-belleville/` *(`[NEW]` `34-01..34-04`)*
  - `docs/handoffs/sessions/2026-12-15-wave-31-track-c.md` *(`[NEW]`)*
- **Forbidden:** `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `packages/app/pwa-sw-plugin.ts`, `packages/kernel/src/**`, `scripts/run-lint.mjs`, `docs/handson/goldens/01-*`..`33-*`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `wasm/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, `CHANGELOG.md`, `package.json` version bumps).

## Goal

Based on the context above, integrate Option B `@sjcad/assembly` Helical Compression/Torsion Springs (`EQ-ASSY-008`) & Almen–Laszlo Belleville Disc Springs (`EQ-ASSY-009`) end-to-end across `@sjcad/assembly`, `Q-01` (`117 -> 119` shards), `@sjcad/app` Worker (`52 -> 52` RPCs) & contextual zero-drift `MachineryPanel`, `OR-14` (`767 -> 777` / `33`), `OR-18` (`85 -> 87` `EQ-*`, `"1.20.0"`, `30/30`), Playwright E2E (`61 -> 62`), and Layer 2 Script `34` (`143 -> 147`, `4/4 PROVED_FAIL`, `33/33` historical dirs untouched), landing App JS `<= 488,500 B` Stretch / `<= 490,000 B` Target (`<= 495,000 B` Hard Cap), `shop-catalogs-main-v1.json <= 650,000 B`, `shop-catalogs-worker-v1.json <= 1,050,000 B`, `P-01 <= 360 ms` Stretch (`<= 380 ms` Target), and `P-11` dual-backend PASS.

## Technical Specification

### Sub-Phase `31B-a` — Root Barrel, `119`-Shard `Q-01`, `OR-18` Manual Sync, Worker (`52 -> 52`), Contextual Zero-Drift `MachineryPanel`, `OR-14` (`777`/`33`), Two-Pass Refresh & Unit Tests

1. **Root Barrel (`0` `TS2308`):** Append `export * from './springs/index.js';` right after `packages/assembly/src/index.ts:97` (`0` `TS2308` collisions across all `259` symbols: `206` existing + `53` new).
2. **`Q-01` `117 -> 119`-Shard Matrix Alignment (`112 -> 114` Ph. 2A modules, `129 -> 131` total mutated files, `20` split files preserved):**
   - `packages/assembly/stryker.config.json` (`L25`): append `"src/springs/helical-springs-fatigue-buckling.ts"` and `"src/springs/belleville-disc-springs.ts"` (HOLD `L30` `"break": 64`!).
   - `scripts/run-mutation-summary.mjs` (`L144`): append `'assembly-springs-helical'`, `'assembly-springs-belleville'` right after `'assembly-mechanisms-joints'`.
   - `.github/workflows/mutation.yml` (`L1, L12, L495, L741`): append `assembly-springs-helical` and `assembly-springs-belleville` matrix entries right after `assembly-mechanisms-joints` (`L491-495`) and update `117 -> 119` header/dispatch/merge counts (preserving the `shard-meta.json` POSIX timer step!).
   - `packages/kernel/tests/w11-group-q-tools.test.ts` (`L536-537, 633, 736, 763, 774, 781, 976, 1820, 1823, 1826, 1882-1885`): append both new assembly shard IDs right after `'assembly-mechanisms-joints'` and update `112 -> 114` Ph. 2A modules / `117 -> 119` shards / `129 -> 131` mutated files (`buildComplete117ShardInputs -> buildComplete119ShardInputs`) while preserving `20` split files, `60 / 50 / 47 / 65 / 64 / 49` floors, `shardStats` tests, and `10` `LINT_GROUPS`.
3. **Off-Thread Worker (`52 -> 52` RPCs, `0` Track C Edits to `main.ts`/`cad-client.ts`/`viewport/**`):**
   - In `packages/app/src/worker/protocol.ts`: append `'springs-belleville-bench'` to `HlrSourceKind` (`L865-869`), add `MachinerySpringsRequestParams` & `MachinerySpringsReportPayload` right after `MachineryMechanismsReportPayload` (`L908`), and add strictly optional `springs?` (`L957-958`) & `springsReport?` (`L998-999`) — strictly **`52 -> 52`** unchanged `WorkerRequest` variants (`L1727-2019`).
   - In `packages/app/src/worker/cad.worker.ts`: add `evaluateSpringsBench()` sharing `mkC`/`mkL`/`mkCir`/`mkPoly`/`mkBox` with `evaluateMechanismsBench` (`L4109`) and short-circuit `if (params.source === 'springs-belleville-bench')` right after `if (params.source === 'mechanisms-bench')` inside `handleGenerateHlrPreview` (`L4326`) & `handleExportHlrOrSetupPackage` (`L4437`) BEFORE `withHlrTargetShape` (`L4346`/`L4468`) — emitting 1:1 LightBurn SVG, AC1015 DXF schematics (`<= 1e-4 mm` envelope), and `K-08 3×` LF-only `.md`/JSON calc sheets (`0` OCCT calls `P-13 = 0`, `0` extra WebGL draw calls, `0` Bridgeport DRO sheets per `V8`).
4. **Contextual Zero-Drift `MachineryPanel` (`packages/app/src/ui/machinery-panel.ts`, `0` `styles.css` Edits):**
   - **CRITICAL GUARD (`w27-machinery-mechanisms-bench.test.ts:86-90`):** Preserve verbatim `this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';` at `L583`! Add `this.#springsControlsEl.hidden = v !== 'springs-belleville-bench';` immediately on `L584`.
   - Build `this.#springsControlsEl` (`className: 'mach-mechanisms-controls'`, `testId: 'mach-springs-controls'`, wrapped in `hiddenEl(...)`) hosting all `10` interactive controls from `R34` §3.3 (`mach-spr-mode`, `mach-spr-wire-mat`, `mach-spr-belleville-mat`, `mach-spr-direction`, `mach-spr-wire-dia-mm` [`2.5`], `mach-spr-mean-dia-mm` [`20.0`], `mach-spr-free-len-mm` [`60.0`], `mach-spr-belleville-od-mm` [`50.0`], `mach-spr-belleville-h0-ratio` [`0.60`], `mach-spr-stack-parallel` [`1`]) plus `data-testid="mach-springs-report"`, and mount immediately after `this.#mechanismsControlsEl` at `L844` -> **`0.0000%` drift across ALL `33/33` historical golden dirs `01`–`33`**.
   - Bind all `4` linear inputs (`mach-spr-wire-dia-mm`, `mach-spr-mean-dia-mm`, `mach-spr-free-len-mm`, `mach-spr-belleville-od-mm`) into `mmVals` (`L405`) + `bindMmFields` (`L650`) + `this.#syncUnit` (`L869-892`), guaranteeing **`0.000 µm` `mm`/`µm`/`in` round-trip parity**. Enforce Single-Side Worker Guard (`0` runtime `@sjcad/assembly` imports — `type`-only!).
5. **Catalogs, `OR-14` (`767 -> 777` / `33`), Test Sync & Mandatory Two-Pass Refresh (`e953436` Discipline):**
   - In `packages/app/public/knowledge/shop-catalogs-v1.json`: append `{ value: 'springs-belleville-bench', label: 'Helical Springs & Belleville Disc-Spring Bench' }` to `uiSelectOptions['mach-hlr-source']`, add `uiSelectOptions['mach-spr-mode']`, `['mach-spr-wire-mat']`, `['mach-spr-belleville-mat']`, & `['mach-spr-direction']` (`+0 B` prod JS), and run mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` (`chunkCopyBlocksMain`/`chunkCopyBlocksWorker` ONLY, `0` rogue/unused/dead/OOB, `dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B`, `dist/knowledge/shop-catalogs-worker-v1.json <= 1,050,000 B`, canonical source `<= 1,400,000 B`, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`, `W25-R4..W30-R4` intact).
   - In `packages/app/public/knowledge/hover-help-v1.json`: insert the `10` lexicographic `OR-14` entries (`mach-spr-belleville-h0-ratio`, `mach-spr-belleville-mat`, `mach-spr-belleville-od-mm`, `mach-spr-direction`, `mach-spr-free-len-mm`, `mach-spr-mean-dia-mm`, `mach-spr-mode`, `mach-spr-stack-parallel`, `mach-spr-wire-dia-mm`, `mach-spr-wire-mat`, `category: "Machinery & Sheet Metal"`, `767 -> 777` / `33` prefixes, `0` collisions, **`0` `M*` jargon**!).
   - Relax `packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts:177` (`expect(entryKeys).toHaveLength(767)` -> `expect(entryKeys.length).toBeGreaterThanOrEqual(767)`), and create `packages/app/tests/w31-assembly-springs-belleville.test.ts` locking `777/33`, `52 -> 52` RPCs, Single-Side Worker Guard, `0` Track C edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `machinery-panel.ts:583` intact, `0.000 µm` `mm`/`µm`/`in` parity on all `4` linear inputs, 1:1 SVG/DXF envelope scale `<= 1e-4 mm`, `reference-default` vs `owner-calibrated`, and full Worker round-trip across all `3` modes (`K-08 3×`, `P-13 = 0`).
6. **`OR-18` Platform & Science Manual Sync (`85 -> 87` `EQ-*`, `"1.20.0"`, `29 -> 30` Audit Tests, `+0 B` `P-18`):**
   - Append Section `## 8` (`### 8.1` `EQ-ASSY-008` & `### 8.2` `EQ-ASSY-009`, `Trap S1`–`Trap S6`) to `docs/manual/04-assemblies-machinery-and-sheet-metal.md` right after `L142`, cross-link spring wire / Belleville mill-certificate calibration in `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`, and update `docs/manual/README.md`.
   - Bump `docs/manual/formula-registry.json` (`L3` `"platformVersion": "1.20.0"`, **strictly preserving `L4` `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`**) and append `EQ-ASSY-008` & `EQ-ASSY-009` (`85 -> 87`).
   - Update `packages/app/tests/manual-science-audit.test.ts` (`L444` `'1.20.0'`, `L448` `87`) and add test `#30` executing `EQ-ASSY-008` & `EQ-ASSY-009` live across `BaseS1`–`BaseS3`, `Trap S1`–`Trap S6`, Zero-Rate Plateau, Reconciliations `#1`–`#2`, and `K-08 3×` determinism.

### Sub-Phase `31B-b` — Playwright E2E (`61 -> 62`), `hover-help.spec.ts` & Layer 2 Script `34` (`143 -> 147`, `4/4 PROVED_FAIL`, `33/33` Historical Dirs Untouched!)

1. **Playwright E2E (`61 -> 62`):**
   - Update `packages/app/e2e/hover-help.spec.ts:192-193` right before the `'active-document'` reset: select `mach-hlr-source = 'springs-belleville-bench'`, assert `mach-springs-controls` visible, run `await check('panel:hlr:springs')`, then reset to `'active-document'` asserting both `mach-mechanisms-controls` & `mach-springs-controls` hidden (`777/33`, `0` orphans).
   - Add `packages/app/e2e/w31-assembly-springs-belleville.spec.ts` verifying `MachineryPanel` Tab 3 -> `mach-springs-controls` hidden on `'active-document'` -> `'springs-belleville-bench'` -> nominal `BaseS1` Compression PASS + 1:1 SVG preview -> `0.000 µm` `mm -> in -> µm -> mm` parity on all `4` linear inputs (`2.5`, `20.0`, `60.0`, `50.0`) -> `Trap S2` slender buckling / `Trap S4a` `'unwind'` FAIL -> `Trap S5a` Belleville snap-through / `Trap S6` parallel-stack hysteresis FAIL -> reset `'active-document'` hiding controls + `E-01` offline SW (`0` console/page/WebGL errors).
2. **Layer 2 Script `34` (`143 -> 147`):**
   - Add `packages/app/handson/scripts/34-w31-assembly-springs-belleville.handson.ts`, `docs/handson/scripts/34-w31-assembly-springs-belleville.md`, and atomic goldens `docs/handson/goldens/34-w31-assembly-springs-belleville/` (`4` steps `34-01..34-04` per `R34` §5.3; atomic commit `golden(34-w31-assembly-springs-belleville): approve 34-01..34-04`).
   - Prove **`4/4 PROVED_FAIL`** via `npm run test:handson:prove-failure -- --script=34`, `0` `window.__*` hooks, `maxDiff <= 0.50%`, and **ALL `33/33` historical golden dirs `01`–`33` `100%` untouched (`0.0000%` drift)**.

## Non-Goals

- Do not edit `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `packages/app/pwa-sw-plugin.ts`, `scripts/run-lint.mjs`, or any historical golden directory `01`–`33`.
- Do not perform the `1.19.0 -> 1.20.0` package version bump or update Coordinator-Only Stage Close docs (`CURRENT-STATE.md`, `SCORECARD.md`, `CHANGELOG.md`, `MASTER-ROADMAP.md`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-15-wave-31-track-c.md`:

```bash
npm run verify
npm run test:coverage
npm run manual:audit && npm run manual:build
/usr/bin/time -v npm run lint  # confirm 10 groups < 10.60 s watch / < 10.80 s warm, 640 files, 0 warnings
npx vitest run packages/app/tests/w31-assembly-springs-belleville.test.ts packages/app/tests/w27-machinery-mechanisms-bench.test.ts packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts packages/app/tests/w17-technical-drawings.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/kernel/tests/w11-group-q-tools.test.ts packages/kernel/tests/boundaries.test.ts
node scripts/check-bundle-size.mjs  # <= 488,500 B Stretch / <= 490,000 B Target (<= 495,000 B Hard), 4,633,543 B +0 B WASM, sw.js <= 2,850 B
# Independent C libbrotlienc.so.1 check + shop-catalogs-main-v1.json <= 650 KB + shop-catalogs-worker-v1.json <= 1,050 KB + 0 rogue/unused/dead/OOB + 0 _B[ in 21 HOT_RAYCAST_METHODS + P-01 <= 360 ms Stretch (<= 380 ms Target) & P-11 dual-backend PASS
# Local Stryker on both new @sjcad/assembly shards (>= 80% kill rate, 0 RuntimeErrors):
npx --workspace=@sjcad/assembly stryker run --mutate "src/springs/helical-springs-fatigue-buckling.ts" --concurrency 4
npx --workspace=@sjcad/assembly stryker run --mutate "src/springs/belleville-disc-springs.ts" --concurrency 4
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
npm run test:handson:prove-failure -- --script=34
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # ONLY 34-w31-assembly-springs-belleville/*!
git diff --name-only origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/ packages/app/src/styles.css  # must be empty!
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H27-T4` + `H27-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Full-Stack, `Q-01` & `OR-14`/`OR-18` Pass (`H27-T4`):** `npm run verify` passes (`62/62` E2E, `0` warnings, `Q-04 < 10.60 s` watch / `< 10.80 s` across `10` groups / `640` files), `119` `Q-01` shards (`114` Ph. 2A modules, `131` mutated files, `20` split files, `60/50/47/65/64/49` floors, both new assembly shards `>= 80%` local Stryker / `0` `RuntimeError`s), `52 -> 52` RPCs with `0` Track C edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, Single-Side Worker Guard clean, `machinery-panel.ts:583` verbatim guard intact, `OR-14 = 777` / `33`, `OR-18` `manual:audit` `30/30` (`87` `EQ-*`, `"1.20.0"`, preserved `"adr"`, zero-CDN `dist/manual.html`), and `P-18 <= 488,500 B` Stretch / `<= 490,000 B` Target (`<= 495,000 B` Hard Cap, `4,633,543 B` `+0 B` WASM, `main <= 650 KB` / `worker <= 1,050 KB`, `P-01 <= 360 ms` Stretch / `<= 380 ms` Target, `P-11` dual-backend PASS, `0` `_B[` in `21` hot methods, two-pass catalog clean).
2. **Metrology & Layer 2 Zero-Drift Pass (`H27-T5` + `H27-T4`):** `0.000 µm` `mm`/`µm`/`in` parity verified on all `4` linear inputs (`mach-spr-wire-dia-mm`, `mach-spr-mean-dia-mm`, `mach-spr-free-len-mm`, `mach-spr-belleville-od-mm`), 1:1 SVG/DXF envelope `<= 1e-4 mm` + no-DRO `V8` + `reference-default` mill-cert disclaimer vs `owner-calibrated` + `K-08 3×` deterministic across all `3` modes, Layer 2 passes `147/147` (`34/34` scripts, `maxDiff <= 0.50%`), Script `34` proves `4/4 PROVED_FAIL`, `0` `window.__*` hooks, and all `33/33` historical golden dirs (`01`–`33`) are `100%` untouched.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H27-T4`/`H27-T5` CERTIFIED PASS are recorded on the PR.
