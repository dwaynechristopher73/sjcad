# Wave 30 Phase 30B — Track C (`W30-APP-INTEGRATION-AND-V1-19`, `feat/wave-30-track-c`) — Root Barrel & `114 -> 116`-Shard `Q-01`, `52 -> 52` Worker RPCs (`0` `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css` Edits), Contextual Zero-Drift `CamPanel` UI, `OR-14` (`758 -> 767` / `33`), `OR-18` (`83 -> 85`, `"1.19.0"`), E2E (`60 -> 61`) & Layer 2 Script `33` (`139 -> 143`)

## Context

- **Role:** `@washington` / `@continental-builder` (Phase 30B Sole Integrator — branched off post-Phase-30A `main` AFTER Stage 0A, Track A, and Track B have all merged).
- **Authority:** [ADR 042](../../../decisions/042-wave-30-v1-19-architecture.md) §4 · [R33](../../../research/R33-wave-30-v1-19-scope.md) §2.2, §3.1, §3.4, §5 · [A26](../../../analysis/A26-wave-30-p18-headroom-and-v1-19-metrology.md) §1.5, §3.5, §4, §5 & Brief `H26-T4` / `H26-T5` · [WAVE-30-MANIFEST.md](./WAVE-30-MANIFEST.md).
- **Zero-Drift & Budget Invariants:** Strictly **`52 -> 52` unchanged `WorkerRequest` variants** (`protocol.ts:1627-1918`, additive `'highspeed-trochoidal-sld'` on `CamUiStrategyId:1361-1368` & optional `highSpeed?`/`highSpeedMeta?`/`highSpeedPost?`/`highSpeedPostReport?` on `GENERATE_CAM_TOOLPATH:1849` / `POST_PROCESS_CAM_PROGRAM:1859`), **`0` edits to `main.ts`, `cad-client.ts`, `viewport/**`, or `styles.css`**, **`0` extra WebGL draw calls** (reusing existing `res.overlay` `Float32Array` transferables!), Single-Side Worker Guard (`0` runtime `@sjcad/cam` imports in `cam-panel.ts`), **strictly preserve `const isWh = this.#stratSel.value === 'workholding-and-probing';` verbatim at `cam-panel.ts:518`** (`w24-workholding-and-probing.test.ts:110`!), **`0.0000%` drift across ALL `32/32` historical golden dirs `01`–`32`**, **`P-18 <= 488,500 B` Stretch / `<= 490,000 B` Target** (Hard Cap `<= 495,000 B`, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,900 B`, `shop-catalogs-v1.json <= 1,320,000 B`, **`P-01 <= 380 ms` Target / `<= 410 ms` Watch**, **`P-11` dual-backend PASS**), mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue/unused/dead/OOB), and all `21` `HOT_RAYCAST_METHODS` + `W25-R4`–`W29-R4` AST soundness proofs preserved.
- **70% Context Valve:** Split cleanly into Sub-Phase `30B-a` (barrel, `116` shards, Worker, `CamPanel`, catalogs/`OR-14`/`OR-18`, unit tests) and Sub-Phase `30B-b` (Playwright E2E `60 -> 61`, `hover-help.spec.ts`, Layer 2 Script `33` `139 -> 143` + `4/4 PROVED_FAIL`) if context approaches `70%`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w30-track-c` on `feat/wave-30-track-c` off post-30A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 24 files + 1 new golden directory):**
  - `packages/cam/src/index.ts` *(append `export * from './highspeed/index.js';` right after `L97`)*
  - `packages/cam/stryker.config.json` *(append right after `L39`; HOLD `L44` `"break": 47`!)*
  - `scripts/run-mutation-summary.mjs` *(append right after `L175`)*
  - `.github/workflows/mutation.yml` *(`L1, L12, L610 [right after cam-probing-pickup-b L606-610], L731`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L536-537, 633, 759-761, 772, 779, 974, 1818, 1821, 1824, 1880-1881, 1883`)*
  - `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/cam-panel.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/public/knowledge/hover-help-v1.json`
  - `packages/app/tests/w8-ui.test.ts` *(`L52-59` ONLY)*, `packages/app/tests/w18-turning-cam.test.ts` *(`L43-51` ONLY)*, `packages/app/tests/w29-leather-forming-seam-studio.test.ts` *(`L142` ONLY)*, `packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts` *(`[NEW]`)*, `packages/app/tests/manual-science-audit.test.ts` *(`L423, L426` + test `#29`)*
  - `docs/manual/07-cam-toolpaths-simulation-and-posts.md`, `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`, `docs/manual/README.md`, `docs/manual/formula-registry.json`
  - `packages/app/e2e/hover-help.spec.ts` *(`L242-246`)*, `packages/app/e2e/w30-cam-highspeed-trochoidal-sld.spec.ts` *(`[NEW]`)*
  - `packages/app/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.handson.ts` *(`[NEW]`)*, `docs/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.md` *(`[NEW]`)*, `docs/handson/goldens/33-w30-cam-highspeed-trochoidal-sld/` *(`[NEW]` `33-01..33-04`)*
  - `docs/handoffs/sessions/2026-12-14-wave-30-track-c.md` *(`[NEW]`)*
- **Forbidden:** `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `packages/kernel/src/**`, `scripts/run-lint.mjs`, `docs/handson/goldens/01-*`..`32-*`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `wasm/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, `CHANGELOG.md`, `package.json` version bumps).

## Goal

Based on the context above, integrate Option C `@sjcad/cam` High-Speed Trochoidal/Adaptive Slot Milling & RCTF (`EQ-CAM-014`) + Stepped-Shank Endmill Deflection & Altintas-Budak Chatter SLD (`EQ-CAM-015`) end-to-end across `@sjcad/cam`, `Q-01` (`114 -> 116` shards), `@sjcad/app` Worker (`52 -> 52` RPCs) & contextual zero-drift `CamPanel`, `OR-14` (`758 -> 767` / `33`), `OR-18` (`83 -> 85` `EQ-*`, `"1.19.0"`, `29/29`), Playwright E2E (`60 -> 61`), and Layer 2 Script `33` (`139 -> 143`, `4/4 PROVED_FAIL`, `32/32` historical dirs untouched), landing App JS `<= 488,500 B` Stretch / `<= 490,000 B` Target (`<= 495,000 B` Hard Cap), `shop-catalogs-v1.json <= 1,320,000 B`, `P-01 <= 380 ms`, and `P-11` dual-backend PASS.

## Technical Specification

### Sub-Phase `30B-a` — Root Barrel, `116`-Shard `Q-01`, `OR-18` Manual Sync, Worker (`52 -> 52`), Contextual Zero-Drift `CamPanel`, `OR-14` (`767`/`33`), Two-Pass Refresh & Unit Tests

1. **Root Barrel (`0` `TS2308`):** Append `export * from './highspeed/index.js';` right after `packages/cam/src/index.ts:97` (`0` `TS2308` collisions across all `376` symbols: `327` existing + `49` new).
2. **`Q-01` `114 -> 116`-Shard Matrix Alignment (`110 -> 112` Ph. 2A modules, `127 -> 129` total mutated files, `19` split files unchanged):**
   - `packages/cam/stryker.config.json` (`L39`): append `"src/highspeed/trochoidal-slot-rctf.ts"` and `"src/highspeed/deflection-and-chatter-sld.ts"` (HOLD `L44` `"break": 47`!).
   - `scripts/run-mutation-summary.mjs` (`L175`): append `'cam-highspeed-trochoidal'`, `'cam-highspeed-chatter-sld'` right after `'cam-probing-pickup-b'`.
   - `.github/workflows/mutation.yml` (`L1, L12, L610, L731`): append `cam-highspeed-trochoidal` and `cam-highspeed-chatter-sld` matrix entries right after `cam-probing-pickup-b` (`L606-610`) and update `114 -> 116` header/dispatch/merge counts (preserving the `shard-meta.json` POSIX timer step!).
   - `packages/kernel/tests/w11-group-q-tools.test.ts` (`L536-537, 633, 759-761, 772, 779, 974, 1818, 1821, 1824, 1880-1881, 1883`): append both new CAM shard IDs and update `110 -> 112` Ph. 2A modules / `114 -> 116` shards / `127 -> 129` mutated files (`buildComplete114ShardInputs -> buildComplete116ShardInputs`) while preserving `L975` `splitFileCount === 19`, `60 / 50 / 47 / 65 / 64 / 47` floors, `shardStats` tests, and `10` `LINT_GROUPS`.
3. **Off-Thread Worker (`52 -> 52` RPCs, `0` `main.ts`/`cad-client.ts`/`viewport/**` Edits):**
   - In `packages/app/src/worker/protocol.ts`: append `'highspeed-trochoidal-sld'` to `CamUiStrategyId` (`L1361-1368`), add `CamHighSpeedGenerateParams`, `CamHighSpeedSummaryMeta`, `CamHighSpeedPostParams`, & `CamHighSpeedPostReport` after `L1393`, and add strictly optional `highSpeed?` (`L1439`), `highSpeedMeta?` (`L1482`), `highSpeedPost?` (`L1516`), & `highSpeedPostReport?` (`L1533`) — strictly **`52 -> 52`** unchanged `WorkerRequest` variants (`L1627-1918`).
   - In `packages/app/src/worker/cad.worker.ts`: add `handleGenerateHighSpeedCam()` & `buildHighSpeedCamPostPayload()` calling `buildHighSpeedCamWorkbench()` and hook into `handleGenerateCamToolpath()` (`L7288`) and `handlePostProcessCamProgram()` (`L7443`), returning `Float32Array` `overlay` (`rapidSegments`/`cutSegments`) transferables (`0` OCCT calls, `P-13 = 0`, `0` extra WebGL draw calls).
4. **Contextual Zero-Drift `CamPanel` (`packages/app/src/ui/cam-panel.ts`, `0` `styles.css` Edits):**
   - Append `{ value: 'highspeed-trochoidal-sld', label: 'High-Speed Trochoidal, Deflection & Chatter SLD' }` to `CAM_STRATEGY_OPTIONS` (`L85-92`) and add `validateCamHighSpeedInput()` & `formatHighSpeedSummary()`.
   - Mount `[hidden]` `this.#hsControlsEl` (`data-testid="cam-highspeed-controls"`, `hidden = true`, `style.display = 'none'`, class `'mach-d02-body'`) directly after `this.#whControlsEl` (`L527`) containing all `9` controls from `R33` §3.4 (`cam-hs-mode-select`, `cam-hs-machine-select`, `cam-hs-substrate-select`, `cam-hs-slot-width-mm` [`16.0`], `cam-hs-slot-length-mm` [`60.0`], `cam-hs-corner-radius-mm` [`12.0`], `cam-hs-stickout-mm` [`32.0`], `cam-hs-apply-rctf-cb` [`checked = true`], `cam-hs-emit-nc-btn`), plus `data-testid="cam-hs-status"` and `<pre data-testid="cam-hs-preview">`.
   - **CRITICAL GUARD (`w24-workholding-and-probing.test.ts:110`):** Preserve verbatim `const isWh = this.#stratSel.value === 'workholding-and-probing';` at `L518`! Toggle `this.#hsControlsEl` ONLY when `this.#stratSel.value === 'highspeed-trochoidal-sld'` -> **`0.0000%` drift across ALL `32/32` historical golden dirs `01`–`32`**.
   - Bind all `4` linear inputs (`cam-hs-slot-width-mm`, `cam-hs-slot-length-mm`, `cam-hs-corner-radius-mm`, `cam-hs-stickout-mm`) into `mmVals` (`L292-295`) and `syncUnit` (`L587-605`), guaranteeing **`0.000 µm` `mm`/`µm`/`in` round-trip parity**. Enforce Single-Side Worker Guard (`0` runtime `@sjcad/cam` imports — `type`-only!).
5. **Catalogs, `OR-14` (`758 -> 767` / `33`), Test Sync & Mandatory Two-Pass Refresh (`e953436` Discipline):**
   - In `packages/app/public/knowledge/shop-catalogs-v1.json`: append `{ value: 'highspeed-trochoidal-sld', label: 'High-Speed Trochoidal, Deflection & Chatter SLD' }` to `uiSelectOptions['cam-strategy-select']` (1:1 identical with `CAM_STRATEGY_OPTIONS` per `w24:132` & `w12:601`), add `uiSelectOptions['cam-hs-mode-select']`, `['cam-hs-machine-select']`, & `['cam-hs-substrate-select']` (`+0 B` prod JS), and run mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` (`chunkCopyBlocksMain`/`chunkCopyBlocksWorker` ONLY, `0` rogue/unused/dead/OOB, `shop-catalogs-v1.json <= 1,320,000 B`, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`, `W25-R4..W29-R4` intact).
   - In `packages/app/public/knowledge/hover-help-v1.json`: insert the `9` lexicographic `OR-14` entries (`cam-hs-apply-rctf-cb`, `cam-hs-corner-radius-mm`, `cam-hs-emit-nc-btn`, `cam-hs-machine-select`, `cam-hs-mode-select`, `cam-hs-slot-length-mm`, `cam-hs-slot-width-mm`, `cam-hs-stickout-mm`, `cam-hs-substrate-select`, `category: "CAM & Toolpaths"`, `758 -> 767` / `33` prefixes, `0` collisions, **`0` `M*` jargon**!).
   - Update `packages/app/tests/w8-ui.test.ts:52-59` & `packages/app/tests/w18-turning-cam.test.ts:43-51` (`6 -> 7` `CAM_STRATEGY_OPTIONS` including `'highspeed-trochoidal-sld'`), relax `packages/app/tests/w29-leather-forming-seam-studio.test.ts:142` (`toBeGreaterThanOrEqual(758)`), and create `packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts` locking `767/33`, `52 -> 52` RPCs, Single-Side Worker Guard, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `w24:110` intact, `0.000 µm` `mm`/`µm`/`in` parity on all `4` linear inputs, 1:1 SVG/NC/DRO & `findForbiddenCncCodeTokens() === 0` on Bridgeport DRO, `reference-default` FRF disclaimer vs `owner-calibrated` `customFrf`, and full Worker round-trip across all `3` modes (`K-08 3×`, `P-13 = 0`).
6. **`OR-18` Platform & Science Manual Sync (`83 -> 85` `EQ-*`, `"1.19.0"`, `28 -> 29` Audit Tests, `+0 B` `P-18`):**
   - Append Sections `## 14` (`EQ-CAM-014`) & `## 15` (`EQ-CAM-015`) (`Trap C1`–`Trap C6`) to `docs/manual/07-cam-toolpaths-simulation-and-posts.md` right after `L228`, cross-link spindle tap-test FRF calibration in `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`, and update `docs/manual/README.md`.
   - Bump `docs/manual/formula-registry.json` (`L3` `"platformVersion": "1.19.0"`, **strictly preserving `L4` `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`**) and append `EQ-CAM-014` & `EQ-CAM-015` (`83 -> 85`).
   - Update `packages/app/tests/manual-science-audit.test.ts` (`L423` `'1.19.0'`, `L426` `85`) and add test `#29` executing `EQ-CAM-014` & `EQ-CAM-015` live across `BaseA1`/`A2`/`BaseB1`/`B2`, `Trap C1`–`Trap C6`, Reconciliations `#1`–`#3`, and `K-08 3×` determinism.

### Sub-Phase `30B-b` — Playwright E2E (`60 -> 61`), `hover-help.spec.ts` & Layer 2 Script `33` (`139 -> 143`, `4/4 PROVED_FAIL`, `32/32` Historical Dirs Untouched!)

1. **Playwright E2E (`60 -> 61`):**
   - Update `packages/app/e2e/hover-help.spec.ts:242-246` to also select `cam-strategy-select = 'highspeed-trochoidal-sld'`, verify `cam-highspeed-controls` visible, check hover-help coverage (`panel:${ctab}:highspeed`), and reset to `'2d-contour'` asserting both `cam-workholding-controls` & `cam-highspeed-controls` hidden (`767/33`, `0` orphans).
   - Add `packages/app/e2e/w30-cam-highspeed-trochoidal-sld.spec.ts` verifying `CamPanel` -> `cam-highspeed-controls` hidden on `'2d-contour'` -> `'highspeed-trochoidal-sld'` -> nominal Haas Al 6061-T6 Trochoidal+SLD PASS (`rctf`, `sweetRpm`, `passed: true`, 3D overlay rendered) -> `0.000 µm` `mm -> in -> µm -> mm` parity on all `4` linear inputs (`16.0`, `60.0`, `12.0`, `32.0`) -> Corner Choke / Uncompensated Rubbing FAIL flip -> Bridgeport Series I DRO-only emission (`forbiddenTokens === '0'`, `.md`) -> reset `'2d-contour'` hiding controls + `E-01` offline SW (`0` console/page/WebGL errors).
2. **Layer 2 Script `33` (`139 -> 143`):**
   - Add `packages/app/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.handson.ts`, `docs/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.md`, and atomic goldens `docs/handson/goldens/33-w30-cam-highspeed-trochoidal-sld/` (`4` steps `33-01..33-04` per `R33` §5.2; atomic commit `golden(33-w30-cam-highspeed-trochoidal-sld): approve 33-01..33-04`).
   - Prove **`4/4 PROVED_FAIL`** via `npm run test:handson:prove-failure -- --script=33`, `0` `window.__*` hooks, `maxDiff <= 0.50%`, and **ALL `32/32` historical golden dirs `01`–`32` `100%` untouched (`0.0000%` drift)**.

## Non-Goals

- Do not edit `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `scripts/run-lint.mjs`, or any historical golden directory `01`–`32`.
- Do not perform the `1.18.0 -> 1.19.0` package version bump or update Coordinator-Only Stage Close docs (`CURRENT-STATE.md`, `SCORECARD.md`, `CHANGELOG.md`, `MASTER-ROADMAP.md`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-14-wave-30-track-c.md`:

```bash
npm run verify
npm run test:coverage
npm run manual:audit && npm run manual:build
/usr/bin/time -v npm run lint  # confirm 10 groups < 10.60 s watch / < 10.80 s warm, 632 files, 0 warnings
npx vitest run packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts packages/app/tests/w24-workholding-and-probing.test.ts packages/app/tests/w8-ui.test.ts packages/app/tests/w18-turning-cam.test.ts packages/app/tests/w29-leather-forming-seam-studio.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/kernel/tests/w11-group-q-tools.test.ts packages/kernel/tests/boundaries.test.ts
node scripts/check-bundle-size.mjs  # <= 488,500 B Stretch / <= 490,000 B Target (<= 495,000 B Hard), 4,633,543 B +0 B WASM, sw.js <= 2,900 B
# Independent C libbrotlienc.so.1 check + shop-catalogs-v1.json <= 1,320,000 B + 0 rogue/unused/dead/OOB + 0 _B[ in 21 HOT_RAYCAST_METHODS + P-01 <= 380 ms & P-11 dual-backend PASS
# Local Stryker on both new @sjcad/cam shards (>= 80% kill rate, 0 RuntimeErrors):
npx --workspace=@sjcad/cam stryker run --mutate "src/highspeed/trochoidal-slot-rctf.ts" --concurrency 4
npx --workspace=@sjcad/cam stryker run --mutate "src/highspeed/deflection-and-chatter-sld.ts" --concurrency 4
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
npm run test:handson:prove-failure -- --script=33
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # ONLY 33-w30-cam-highspeed-trochoidal-sld/*!
git diff --name-only origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/ packages/app/src/styles.css  # must be empty!
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H26-T4` + `H26-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Full-Stack, `Q-01` & `OR-14`/`OR-18` Pass (`H26-T4`):** `npm run verify` passes (`61/61` E2E, `0` warnings, `Q-04 < 10.60 s` watch / `< 10.80 s` across `10` groups / `632` files), `116` `Q-01` shards (`112` Ph. 2A modules, `129` mutated files, `19` split files, `60/50/47/65/64/47` floors, both new CAM shards `>= 80%` local Stryker / `0` `RuntimeError`s), `52 -> 52` RPCs with `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, Single-Side Worker Guard clean, `cam-panel.ts:518` `isWh` intact, `OR-14 = 767` / `33`, `OR-18` `manual:audit` `29/29` (`85` `EQ-*`, `"1.19.0"`, preserved `"adr"`, zero-CDN `dist/manual.html`), and `P-18 <= 488,500 B` Stretch / `<= 490,000 B` Target (`<= 495,000 B` Hard Cap, `4,633,543 B` `+0 B` WASM, `shop-catalogs-v1.json <= 1,320,000 B`, `P-01 <= 380 ms`, `P-11` dual-backend PASS, `0` `_B[` in `21` hot methods, two-pass catalog clean).
2. **Metrology & Layer 2 Zero-Drift Pass (`H26-T5` + `H26-T4`):** `0.000 µm` `mm`/`µm`/`in` parity verified on all `4` linear inputs (`cam-hs-slot-width-mm`, `cam-hs-slot-length-mm`, `cam-hs-corner-radius-mm`, `cam-hs-stickout-mm`), 1:1 SVG/NC/DRO + Bridgeport `findForbiddenCncCodeTokens() === 0` + `reference-default` FRF disclaimer vs `owner-calibrated` `customFrf` + `K-08 3×` deterministic across all `3` modes, Layer 2 passes `143/143` (`33/33` scripts, `maxDiff <= 0.50%`), Script `33` proves `4/4 PROVED_FAIL`, `0` `window.__*` hooks, and all `32/32` historical golden dirs (`01`–`32`) are `100%` untouched.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H26-T4`/`H26-T5` CERTIFIED PASS are recorded on the PR.
