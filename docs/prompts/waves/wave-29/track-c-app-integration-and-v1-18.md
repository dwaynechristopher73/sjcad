# Wave 29 Phase 29B — Track C (`W29-APP-INTEGRATION-AND-V1-18`, `feat/wave-29-track-c`) — Root Barrel & `112 -> 114`-Shard `Q-01`, `52 -> 52` Worker RPCs (`0` `main.ts`/`cad-client.ts`/`viewport/**` Edits), Contextual Zero-Drift `StudioDrawer` UI, `OR-14` (`750 -> 758` / `33`), `OR-18` (`81 -> 83`, `"1.18.0"`), E2E (`59 -> 60`) & Layer 2 Script `32` (`135 -> 139`)

## Context

- **Role:** `@washington` / `@continental-builder` (Phase 29B Sole Integrator — branched off post-Phase-29A `main` AFTER Stage 0A, Track A, and Track B have all merged).
- **Authority:** [ADR 041](../../../decisions/041-wave-29-v1-18-architecture.md) §4 · [R32](../../../research/R32-wave-29-v1-18-scope.md) §2.2, §3.1, §3.4, §5 · [A25](../../../analysis/A25-wave-29-p18-headroom-and-v1-18-metrology.md) §1.5, §3.5, §4, §5 & Brief `H25-T4` / `H25-T5` · [WAVE-29-MANIFEST.md](./WAVE-29-MANIFEST.md).
- **Zero-Drift & Budget Invariants:** Strictly **`52 -> 52` unchanged `WorkerRequest` variants** (`protocol.ts:1552-1823`, additive `'forming-mold-seam'` on `LeatherStudioTemplateKind:138-144` & `forming?`/`formingReport?` on `BUILD_LEATHER_PATTERN:1630` -> `LEATHER_PATTERN_BUILT:1924`), **`0` edits to `main.ts`, `cad-client.ts`, `viewport/**`, or `styles.css`**, **`0` extra WebGL draw calls**, Single-Side Worker Guard (`0` runtime `@sjcad/leather` imports in `packages/app/src/ui/`), **strictly preserve `const isProd = kind === 'production-grading-lacing';` verbatim at `studio-drawer.ts:1888`** (`w26-leather-production-studio.test.ts:90-96`!), **`0.0000%` drift across ALL `31/31` historical golden dirs `01`–`31`**, **`P-18 <= 488,500 B` Stretch / `<= 490,000 B` Target** (Hard Cap `<= 495,000 B`, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,900 B`, `shop-catalogs-v1.json <= 1,260,000 B`, **`P-01 <= 380 ms` Target / `<= 410 ms` Watch**, **`P-11` dual-backend PASS**), mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue/unused/dead/OOB), and all `21` `HOT_RAYCAST_METHODS` + `W25-R4`–`W28-R4` AST soundness proofs preserved.
- **70% Context Valve:** Split cleanly into Sub-Phase `29B-a` (barrel, `114` shards, Worker, UI, catalogs/`OR-14`/`OR-18`, unit tests) and Sub-Phase `29B-b` (Playwright E2E `59 -> 60`, `hover-help.spec.ts`, Layer 2 Script `32` `135 -> 139` + `4/4 PROVED_FAIL`) if context approaches `70%`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w29-track-c` on `feat/wave-29-track-c` off post-29A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 22 files + 1 new golden directory):**
  - `packages/leather/src/index.ts` *(append `export * from './forming/index.js';` right after `L81`)*
  - `packages/leather/stryker.config.json` *(`L37`; HOLD `L57` `"break": 45`!)*
  - `scripts/run-mutation-summary.mjs` *(`L114-115`)*
  - `.github/workflows/mutation.yml` *(`L1, L12, L425, L721`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L536-537, 633, 722, 759, 770, 777, 972, 1816, 1819, 1822, 1879, 1881`)*
  - `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/studio-drawer.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/public/knowledge/hover-help-v1.json`
  - `packages/app/tests/w28-horology-case-rotor-bench.test.ts` *(`L180` ONLY)*, `packages/app/tests/w29-leather-forming-seam-studio.test.ts` *(`[NEW]`)*, `packages/app/tests/manual-science-audit.test.ts` *(`L407, L410` + test `#28`)*
  - `docs/manual/03-leathercraft-and-surface-unrolling.md`, `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`, `docs/manual/README.md`, `docs/manual/formula-registry.json`
  - `packages/app/e2e/hover-help.spec.ts` *(`L135-136`)*, `packages/app/e2e/w29-leather-forming-seam-studio.spec.ts` *(`[NEW]`)*
  - `packages/app/handson/scripts/32-w29-leather-forming-seam-studio.handson.ts` *(`[NEW]`)*, `docs/handson/scripts/32-w29-leather-forming-seam-studio.md` *(`[NEW]`)*, `docs/handson/goldens/32-w29-leather-forming-seam-studio/` *(`[NEW]` `32-01..32-04`)*
  - `docs/handoffs/sessions/2026-12-14-wave-29-track-c.md` *(`[NEW]`)*
- **Forbidden:** `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `packages/kernel/src/**`, `scripts/run-lint.mjs`, `docs/handson/goldens/01-*`..`31-*`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `wasm/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, `CHANGELOG.md`, `package.json` version bumps).

## Goal

Based on the context above, integrate Option A `@sjcad/leather` Wet-Molding Tooling Compensation (`EQ-LEATH-016`) & Gusset Corner-Dart / Piping / Seam Tension Balance (`EQ-LEATH-017`) end-to-end across `@sjcad/leather`, `Q-01` (`112 -> 114` shards), `@sjcad/app` Worker (`52 -> 52` RPCs) & contextual zero-drift `StudioDrawer`, `OR-14` (`750 -> 758` / `33`), `OR-18` (`81 -> 83` `EQ-*`, `"1.18.0"`, `28/28`), Playwright E2E (`59 -> 60`), and Layer 2 Script `32` (`135 -> 139`, `4/4 PROVED_FAIL`, `31/31` historical dirs untouched), landing App JS `<= 488,500 B` Stretch / `<= 490,000 B` Target (`<= 495,000 B` Hard Cap), `shop-catalogs-v1.json <= 1,260,000 B`, `P-01 <= 380 ms`, and `P-11` dual-backend PASS.

## Technical Specification

### Sub-Phase `29B-a` — Root Barrel, `114`-Shard `Q-01`, `OR-18` Manual Sync, Worker (`52 -> 52`), Contextual Zero-Drift `StudioDrawer`, `OR-14` (`758`/`33`), Two-Pass Refresh & Unit Tests

1. **Root Barrel (`0` `TS2308`):** Append `export * from './forming/index.js';` right after `packages/leather/src/index.ts:81` (`0` `TS2308` collisions across all `611` symbols: `572` existing + `39` new).
2. **`Q-01` `112 -> 114`-Shard Matrix Alignment (`108 -> 110` Ph. 2A modules, `125 -> 127` total mutated files, `19` split files unchanged):**
   - `packages/leather/stryker.config.json` (`L37`): append `"src/forming/wet-molding-tooling.ts"` and `"src/forming/gusset-darts-and-seam-balance.ts"` (HOLD `L57` `"break": 45`!).
   - `scripts/run-mutation-summary.mjs` (`L114-115`): append `'leather-forming-wet-mold'`, `'leather-forming-seam-balance'` right after `'leather-production-yield'`.
   - `.github/workflows/mutation.yml` (`L1, L12, L425, L721`): append `leather-forming-wet-mold` and `leather-forming-seam-balance` matrix entries right after `leather-production-yield` and update `112 -> 114` header/dispatch/merge counts (preserving the `shard-meta.json` POSIX timer step!).
   - `packages/kernel/tests/w11-group-q-tools.test.ts` (`L536-537, 633, 722, 759, 770, 777, 972, 1816, 1819, 1822, 1879, 1881`): append both new leather shard IDs and update `108 -> 110` Ph. 2A modules / `112 -> 114` shards / `125 -> 127` mutated files while preserving `L973` `splitFileCount === 19`, `60 / 50 / 45 / 65 / 64 / 47` floors, `shardStats` tests, and `10` `LINT_GROUPS`.
3. **Off-Thread Worker (`52 -> 52` RPCs, `0` `main.ts`/`cad-client.ts`/`viewport/**` Edits):**
   - In `packages/app/src/worker/protocol.ts`: append `'forming-mold-seam'` to `LeatherStudioTemplateKind` (`L138-144`), add `LeatherFormingRequestParams` & `LeatherFormingReportSummary` after `L274`, and add optional `readonly forming?: LeatherFormingRequestParams | undefined;` (`L291-292`) and `readonly formingReport?: LeatherFormingReportSummary | undefined;` (`L315-316`) — strictly **`52 -> 52`** unchanged `WorkerRequest` variants (`L1552-1823`).
   - In `packages/app/src/worker/cad.worker.ts`: add `buildLeatherFormingForWorker()` calling `buildLeatherFormingWorkbench()` and wire `case 'forming-mold-seam':` inside `handleBuildLeatherPattern()` (`L1783-1784`) feeding SVG preview, `cachedStudioPatterns`, `cachedActive2DDocument`, `L-04` Nesting, and Tier-1 SVG/DXF/Clicker/HPGL exports (`0` OCCT calls, `P-13 = 0`, `0` WebGL draw calls).
4. **Contextual Zero-Drift `StudioDrawer` (`packages/app/src/ui/studio-drawer.ts`, `0` `styles.css` Edits):**
   - Mount `[hidden]` `this.#formingControlsBox` (`data-testid="leather-forming-controls"`, class `'studio-specialty-box'`, reusing existing `[hidden]` CSS verified by `w26-leather-production-studio.test.ts:97-98`) right after `this.#productionControlsBox` (`L955`) containing the `8` controls from `R32` §3.4 (`leather-form-mode`, `leather-form-needle-nm`, `leather-form-buck-depth-mm` [`16`], `leather-form-draft-deg` [`8`], `leather-form-corner-radius-mm` [`25`], `leather-form-piping-mm` [`2.5`], `leather-form-skive-pct` [`45`], `leather-form-top-tension-n` [`10.14` — noting Rec. #3c: yields `z* = 0.500119`, `'balanced'`]), plus `data-testid="leather-forming-metrics"` and `<pre data-testid="leather-forming-sheet-pre">`.
   - **CRITICAL GUARD (`w26-leather-production-studio.test.ts:90-96`):** Preserve verbatim `const isProd = kind === 'production-grading-lacing';` at `L1888` and `this.#specialtyControlsBox` before `this.#productionControlsBox` (`L954-955`)! Toggle `this.#formingControlsBox` ONLY when `kind === 'forming-mold-seam'` -> **`0.0000%` drift across ALL `31/31` historical golden dirs `01`–`31`**.
   - Sync all `3` linear inputs (`leather-form-buck-depth-mm`, `leather-form-corner-radius-mm`, `leather-form-piping-mm`) via `#syncFormingInputsForUnit` alongside `#syncProductionInputsForUnit` (`L1812, L1874`), guaranteeing **`0.000 µm` `mm`/`µm`/`in` round-trip parity**. Enforce Single-Side Worker Guard (`0` runtime `@sjcad/leather` imports — `type`-only!).
5. **Catalogs, `OR-14` (`750 -> 758` / `33`) & Mandatory Two-Pass Refresh (`e953436` Discipline):**
   - In `packages/app/public/knowledge/shop-catalogs-v1.json`: append `{ value: 'forming-mold-seam', label: 'Wet-Molding Tooling, Corner Darts & Seam Balance' }` to `uiSelectOptions['leather-template-select']`, add `uiSelectOptions['leather-form-mode']` & `['leather-form-needle-nm']` (`+0 B` prod JS), and run mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` (`chunkCopyBlocksMain`/`chunkCopyBlocksWorker` ONLY, `0` rogue/unused/dead/OOB, `shop-catalogs-v1.json <= 1,260,000 B`, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`, `W25-R4..W28-R4` intact).
   - In `packages/app/public/knowledge/hover-help-v1.json`: insert the `8` lexicographic `OR-14` entries (`leather-form-buck-depth-mm`, `leather-form-corner-radius-mm`, `leather-form-draft-deg`, `leather-form-mode`, `leather-form-needle-nm`, `leather-form-piping-mm`, `leather-form-skive-pct`, `leather-form-top-tension-n`, `category: "Surfacing & Leather"`, `750 -> 758` / `33` prefixes, `0` collisions, **`0` `M*` jargon**!).
   - Relax `packages/app/tests/w28-horology-case-rotor-bench.test.ts:180` (`toBeGreaterThanOrEqual(750)`) and create `packages/app/tests/w29-leather-forming-seam-studio.test.ts` locking `758/33`, `52 -> 52` RPCs, Single-Side Worker Guard, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `w26-leather-production-studio.test.ts:90-96` intact, `0.000 µm` `mm`/`µm`/`in` parity on all `3` linear inputs, 1:1 CCW/CW SVG/DXF/Clicker contour parity, Test 4 Zero-Fabrication & `DFM-L04`, and full Worker round-trip across all `3` modes (`K-08 3×`, `P-13 = 0`).
6. **`OR-18` Platform & Science Manual Sync (`81 -> 83` `EQ-*`, `"1.18.0"`, `27 -> 28` Audit Tests, `+0 B` `P-18`):**
   - Append Section `## 7` (`EQ-LEATH-016`, `EQ-LEATH-017`, `Trap L11`–`Trap L16`) to `docs/manual/03-leathercraft-and-surface-unrolling.md` right after `L213`, cross-link Test 4 in `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`, and update `docs/manual/README.md`.
   - Bump `docs/manual/formula-registry.json` (`L3` `"platformVersion": "1.18.0"`, **strictly preserving `L4` `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`**) and append `EQ-LEATH-016` & `EQ-LEATH-017` (`81 -> 83`).
   - Update `packages/app/tests/manual-science-audit.test.ts` (`L407` `'1.18.0'`, `L410` `83`) and add test `#28` executing `EQ-LEATH-016` & `EQ-LEATH-017` live across Baselines A & B, `Trap L11`–`Trap L16`, Reconciliations `#1`–`#3`, and `K-08 3×` determinism.

### Sub-Phase `29B-b` — Playwright E2E (`59 -> 60`), `hover-help.spec.ts` & Layer 2 Script `32` (`135 -> 139`, `4/4 PROVED_FAIL`, `31/31` Historical Dirs Untouched!)

1. **Playwright E2E (`59 -> 60`):**
   - Update `packages/app/e2e/hover-help.spec.ts:135-136` to also select `leather-template-select = 'forming-mold-seam'`, verify `leather-forming-controls` visible, check hover-help coverage (`studio:leather:forming`), and reset to `'wallet'` (`758/33`, `0` orphans).
   - Add `packages/app/e2e/w29-leather-forming-seam-studio.spec.ts` verifying `StudioDrawer` -> `leather-forming-controls` hidden on `'wallet'` -> `'forming-mold-seam'` -> Wet-Mold Tooling (`3` patterns + SVG preview + `passed: true`) -> `0.000 µm` `mm -> in -> µm -> mm` parity on `leather-form-buck-depth-mm` (`16`), `leather-form-corner-radius-mm` (`25`), & `leather-form-piping-mm` (`2.5`) -> Turned Gusset Darts (`7` darts + piping strip) -> Cobra Class 4 Tension Balance (`18 N` `knots-on-top` FAIL -> `10.14 N` `balanced` PASS flip) -> reset `'wallet'` hiding controls + `E-01` offline SW (`0` console/page/WebGL errors).
2. **Layer 2 Script `32` (`135 -> 139`):**
   - Add `packages/app/handson/scripts/32-w29-leather-forming-seam-studio.handson.ts`, `docs/handson/scripts/32-w29-leather-forming-seam-studio.md`, and atomic goldens `docs/handson/goldens/32-w29-leather-forming-seam-studio/` (`4` steps `32-01..32-04` per `R32` §5.2; atomic commit `golden(32-w29-leather-forming-seam-studio): approve 32-01..32-04`).
   - Prove **`4/4 PROVED_FAIL`** via `npm run test:handson:prove-failure -- --script=32`, `0` `window.__*` hooks, `maxDiff <= 0.50%`, and **ALL `31/31` historical golden dirs `01`–`31` `100%` untouched (`0.0000%` drift)**.

## Non-Goals

- Do not edit `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `scripts/run-lint.mjs`, or any historical golden directory `01`–`31`.
- Do not perform the `1.17.0 -> 1.18.0` package version bump or update Coordinator-Only Stage Close docs (`CURRENT-STATE.md`, `SCORECARD.md`, `CHANGELOG.md`, `MASTER-ROADMAP.md`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-14-wave-29-track-c.md`:

```bash
npm run verify
npm run test:coverage
npm run manual:audit && npm run manual:build
/usr/bin/time -v npm run lint  # confirm 10 groups < 10.60 s watch / < 10.80 s warm, 624 files, 0 warnings
npx vitest run packages/app/tests/w29-leather-forming-seam-studio.test.ts packages/app/tests/w26-leather-production-studio.test.ts packages/app/tests/w28-horology-case-rotor-bench.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/kernel/tests/w11-group-q-tools.test.ts packages/kernel/tests/boundaries.test.ts
node scripts/check-bundle-size.mjs  # <= 488,500 B Stretch / <= 490,000 B Target (<= 495,000 B Hard), 4,633,543 B +0 B WASM, sw.js <= 2,900 B
# Independent C libbrotlienc.so.1 check + shop-catalogs-v1.json <= 1,260,000 B + 0 rogue/unused/dead/OOB + 0 _B[ in 21 HOT_RAYCAST_METHODS + P-01 <= 380 ms & P-11 dual-backend PASS
# Local Stryker on both new @sjcad/leather shards (>= 80% kill rate, 0 RuntimeErrors):
npx --workspace=@sjcad/leather stryker run --mutate "src/forming/wet-molding-tooling.ts" --concurrency 4
npx --workspace=@sjcad/leather stryker run --mutate "src/forming/gusset-darts-and-seam-balance.ts" --concurrency 4
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
npm run test:handson:prove-failure -- --script=32
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # ONLY 32-w29-leather-forming-seam-studio/*!
git diff --name-only origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/ packages/app/src/styles.css  # must be empty!
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H25-T4` + `H25-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Full-Stack, `Q-01` & `OR-14`/`OR-18` Pass (`H25-T4`):** `npm run verify` passes (`60/60` E2E, `0` warnings, `Q-04 < 10.60 s` watch / `< 10.80 s` across `10` groups / `624` files), `114` `Q-01` shards (`110` Ph. 2A modules, `127` mutated files, `19` split files, `60/50/45/65/64/47` floors, both new leather shards `>= 80%` local Stryker / `0` `RuntimeError`s), `52 -> 52` RPCs with `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, Single-Side Worker Guard clean, `w26-leather-production-studio.test.ts:90-96` intact, `OR-14 = 758` / `33`, `OR-18` `manual:audit` `28/28` (`83` `EQ-*`, `"1.18.0"`, preserved `"adr"`, zero-CDN `dist/manual.html`), and `P-18 <= 488,500 B` Stretch / `<= 490,000 B` Target (`<= 495,000 B` Hard Cap, `4,633,543 B` `+0 B` WASM, `shop-catalogs-v1.json <= 1,260,000 B`, `P-01 <= 380 ms`, `P-11` dual-backend PASS, `0` `_B[` in `21` hot methods, two-pass catalog clean).
2. **Metrology & Layer 2 Zero-Drift Pass (`H25-T5` + `H25-T4`):** `0.000 µm` `mm`/`µm`/`in` parity verified on `leather-form-buck-depth-mm`, `leather-form-corner-radius-mm`, & `leather-form-piping-mm`, 1:1 CCW/CW SVG/DXF/Clicker contours + Test 4 Zero-Fabrication + `DFM-L04` + `K-08 3×` deterministic across all `3` modes, Layer 2 passes `139/139` (`32/32` scripts, `maxDiff <= 0.50%`), Script `32` proves `4/4 PROVED_FAIL`, `0` `window.__*` hooks, and all `31/31` historical golden dirs (`01`–`31`) are `100%` untouched.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H25-T4`/`H25-T5` CERTIFIED PASS are recorded on the PR.
