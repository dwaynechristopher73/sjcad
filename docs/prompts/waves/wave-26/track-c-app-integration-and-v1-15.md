# Wave 26 Phase 26B — Track C (`W26-APP-INTEGRATION-AND-V1-15`, `feat/wave-26-track-c`) — Root Barrel & `105 -> 107`-Shard `Q-01`, `52 -> 52` Worker RPCs (`0` `main.ts`/`cad-client.ts`/`viewport/**` Edits), Contextual Zero-Drift `StudioDrawer` UI, `OR-14` (`724 -> 732` / `33`), `OR-18` (`75 -> 77`, `"1.15.0"`), E2E (`56 -> 57`) & Layer 2 Script `29` (`123 -> 127`)

## Context

- **Role:** `@washington` / `@continental-builder` (Phase 26B Sole Integrator — branched off post-Phase-26A `main` AFTER Stage 0A, Track A, and Track B have all merged).
- **Authority:** [ADR 038](../../../decisions/038-wave-26-v1-15-architecture.md) §4 · [R29](../../../research/R29-wave-26-v1-15-scope.md) §2.2, §3.1, §3.4, §4.3–§4.5, §5 · [A22](../../../analysis/A22-wave-26-p18-headroom-and-v1-15-metrology.md) §1.4, §2.6, §3.1 & Brief `H22-T5` / `H22-T6` · [WAVE-26-MANIFEST.md](./WAVE-26-MANIFEST.md).
- **Zero-Drift & Budget Invariants:** Strictly **`52 -> 52` unchanged `WorkerRequest` variants** (`LeatherStudioTemplateKind` at `protocol.ts:121-126`, `LeatherPatternRequestParams` at `protocol.ts:222-238`, `LeatherPatternResultPayload` at `protocol.ts:240-261`, `handleBuildLeatherPattern` at `cad.worker.ts:1657`), **`0` edits to `main.ts`, `cad-client.ts`, or `viewport/**`**, **`0` extra WebGL draw calls**, Single-Side Worker Guard (`0` runtime `@sjcad/leather` imports in `packages/app/src/ui/`), **`0.0000%` drift across all `28/28` historical golden dirs `01`–`28`**, **`P-18 <= 490,000 B` Target** (Stretch `<= 488,000 B` / Hard Cap `<= 495,000 B`, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,900 B`), mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys, `0` unused, `0` OOB), and `e8c435e` `18` `HOT_RAYCAST_METHODS` / `P-11 <= 0.90 ms` / `W25-R4` AST soundness preserved.
- **70% Context Valve:** Split cleanly into Sub-Phase `26B-a` (barrel, `107` shards, Worker, UI, catalogs/`OR-14`/`OR-18`, unit tests) and Sub-Phase `26B-b` (Playwright E2E `56 -> 57`, `hover-help.spec.ts`, Layer 2 Script `29` `123 -> 127` + `4/4 PROVED_FAIL`) if context approaches `70%`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w26-track-c` on `feat/wave-26-track-c` off post-26A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 22 files + 1 new golden directory):**
  - `packages/leather/src/index.ts` *(append `export * from './production/index.js';` right after `L80`)*
  - `packages/leather/stryker.config.json` *(`L35`; keep `L55` `"break": 42`!)*
  - `scripts/run-mutation-summary.mjs` *(`L112`)*
  - `.github/workflows/mutation.yml` *(`L1, L12, L411-415, L674`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L515-516, 612, 695, 727, 738, 745, 924, 1533, 1539, 1596`)*
  - `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/studio-drawer.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/public/knowledge/hover-help-v1.json`
  - `packages/app/tests/w25-horology-chronometry.test.ts` *(`L155` ONLY)*, `packages/app/tests/w26-leather-production-studio.test.ts` *(`[NEW]`)*, `packages/app/tests/manual-science-audit.test.ts` *(`L349, L352` + test `#25`)*
  - `docs/manual/03-leathercraft-and-surface-unrolling.md`, `docs/manual/06-interchange-and-physical-manufacturing.md`, `docs/manual/README.md`, `docs/manual/formula-registry.json`
  - `packages/app/e2e/hover-help.spec.ts` *(`L129-134`)*, `packages/app/e2e/w26-leather-production-studio.spec.ts` *(`[NEW]`)*
  - `packages/app/handson/scripts/29-w26-leather-production-studio.handson.ts` *(`[NEW]`)*, `docs/handson/scripts/29-w26-leather-production-studio.md` *(`[NEW]`)*, `docs/handson/goldens/29-w26-leather-production-studio/` *(`[NEW]` `29-01..29-04`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-26-track-c.md` *(`[NEW]`)*
- **Forbidden:** `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/kernel/src/**`, `scripts/run-lint.mjs`, `docs/handson/goldens/01-*`..`28-*`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `wasm/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, `CHANGELOG.md`, `package.json` version bumps).

## Goal

Based on the context above, integrate Option A Leathercraft Production Studio end-to-end across `@sjcad/leather`, `Q-01` (`105 -> 107` shards), `@sjcad/app` Worker (`52 -> 52` RPCs) & contextual zero-drift `StudioDrawer`, `OR-14` (`724 -> 732` / `33`), `OR-18` (`75 -> 77` `EQ-*`, `"1.15.0"`, `25/25`), Playwright E2E (`56 -> 57`), and Layer 2 Script `29` (`123 -> 127`, `4/4 PROVED_FAIL`, `28/28` historical dirs untouched), landing App JS `<= 490,000 B` Target (`<= 495,000 B` Hard Cap).

## Technical Specification

### Sub-Phase `26B-a` — Root Barrel, `107`-Shard `Q-01`, `OR-18` Manual Sync, Worker (`52 -> 52`), Contextual Zero-Drift `StudioDrawer`, `OR-14` (`732`/`33`), Two-Pass Refresh & Unit Tests

1. **Root Barrel (`0` `TS2308`):** Append `export * from './production/index.js';` right after `packages/leather/src/index.ts:80`.
2. **`Q-01` `105 -> 107`-Shard Matrix Alignment (`0` new `@anchor` splits, `102 -> 104` Ph. 2A, `119 -> 121` pure modules, `18` split files unchanged):**
   - `packages/leather/stryker.config.json` (`L35`): append `"src/production/contoured-grading-and-lacing.ts"` and `"src/production/hide-yield-and-shop-costing.ts"` (preserve `L55` `"break": 42`!).
   - `scripts/run-mutation-summary.mjs` (`L112`): append `'leather-production-grading'`, `'leather-production-yield'` right after `'leather-specialty-cutlist'`.
   - `.github/workflows/mutation.yml` (`L1, L12, L411-415, L674`): append `leather-production-grading` and `leather-production-yield` matrix entries matching the exact `leather-specialty-cutlist` schema and update `105 -> 107` header/summary shard counts (`L1, L12, L674`).
   - `packages/kernel/tests/w11-group-q-tools.test.ts` (`L515-516, 612, 695, 727, 738, 745, 924, 1533, 1539, 1596`): add both new leather shard IDs and update `102 -> 104` Ph. 2A / `105 -> 107` shards / `119 -> 121` pure modules while preserving `L925` `splitFileCount === 18`, `60 / 50 / 42 / 58 / 61 / 47` floors, and `10` `LINT_GROUPS`.
3. **Off-Thread Worker (`52 -> 52` RPCs, `0` `main.ts`/`cad-client.ts`/`viewport/**` Edits):**
   - Extend `LeatherStudioTemplateKind` (`packages/app/src/worker/protocol.ts:121-126`) with `'production-grading-lacing'`, add optional `readonly production?: LeatherProductionRequestParams | undefined` on `LeatherPatternRequestParams` (`L222-238`) and optional `readonly productionReport?: LeatherProductionReportSummary | undefined` on `LeatherPatternResultPayload` (`L240-261`) matching `R29` §3.4.
   - Add `case 'production-grading-lacing':` inside `handleBuildLeatherPattern` (`packages/app/src/worker/cad.worker.ts:1657`) calling `@sjcad/leather` production solvers and feeding `cachedStudioPatterns`, `cachedActive2DDocument`, live SVG preview, `L-04` Nesting, and Tier-1 SVG/DXF/Clicker/HPGL exports (`P-13 = 0`, `K-08 3×` deterministic).
4. **Contextual Zero-Drift `StudioDrawer` (`packages/app/src/ui/studio-drawer.ts`):**
   - Mount `[hidden]` `data-testid="leather-production-controls"` sibling right after `this.#specialtyControlsBox` (`L981`), toggled in `#syncTemplateVisibility` (`L1920-1934`) ONLY when `kind === 'production-grading-lacing'` (default stays `'wallet'`, guaranteeing `0.0000%` drift on `07`, `13`, `15`, `26`, and all `28/28` historical dirs!).
   - Controls: `leather-prod-mode`, `leather-prod-cut-region`, `leather-prod-fastener`, `leather-prod-lace-pattern`, `leather-prod-size-min`, `leather-prod-size-max`, `leather-prod-taper-deg`, and `leather-prod-stack-mm` (synced beside `#syncSpecialtyInputsForUnit` at `L1851-1854` for `0.000 µm` `mm`/`µm`/`in` round-trip parity), dispatched through existing `leather-build-btn` (`L878`) -> `callbacks.onBuildLeatherPattern(...)` (`main.ts:2063` untouched!).
   - Enforce Single-Side Worker Guard (`0` runtime `@sjcad/leather` imports in `packages/app/src/ui/`).
5. **Catalogs, `OR-14` (`724 -> 732` / `33`) & Mandatory Two-Pass Refresh (`e953436` Discipline):**
   - In `packages/app/public/knowledge/shop-catalogs-v1.json`: append `{ value: 'production-grading-lacing', label: 'Production Grading, Lacing & Hide Yield' }` to `uiSelectOptions['leather-template-select']`, add `uiSelectOptions['leather-prod-mode']`, `['leather-prod-cut-region']`, `['leather-prod-fastener']`, `['leather-prod-lace-pattern']` (`+0 B` prod JS), and run the mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` refresh (`chunkCopyBlocksMain`/`chunkCopyBlocksWorker` ONLY, `0` rogue `chunkCopyBlocks` key, `0` unused, `0` OOB, `e8c435e` `18` `HOT_RAYCAST_METHODS` + `W25-R4` intact).
   - In `packages/app/public/knowledge/hover-help-v1.json`: add the `8` lexicographic static `OR-14` entries (`leather-prod-{cut-region,fastener,lace-pattern,mode,size-max,size-min,stack-mm,taper-deg}`, `category: "Leathercraft"`, `0` `M*` jargon, `724 -> 732` / `33` prefixes).
   - Relax `packages/app/tests/w25-horology-chronometry.test.ts:155` (`toBeGreaterThanOrEqual(724)`) and create `packages/app/tests/w26-leather-production-studio.test.ts` locking `732/33`, `52 -> 52` RPCs, Single-Side Worker Guard, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `mm`/`µm`/`in` parity, and Worker round-trip (`K-08 3×`, `P-13 = 0`).
6. **`OR-18` Platform & Science Manual Sync (`75 -> 77` `EQ-*`, `"1.15.0"`, `24 -> 25` Audit Tests, `+0 B` `P-18`):**
   - Append Section `## 6` (`EQ-LEATH-014`, `EQ-LEATH-015`, `Trap L5`–`L10`) to `docs/manual/03-leathercraft-and-surface-unrolling.md` and cross-link in `docs/manual/06-interchange-and-physical-manufacturing.md` & `docs/manual/README.md`.
   - Bump `docs/manual/formula-registry.json` (`"platformVersion": "1.15.0"`, **strictly preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`**) and append `EQ-LEATH-014` & `EQ-LEATH-015` (`75 -> 77`).
   - Update `packages/app/tests/manual-science-audit.test.ts` (`L349` `'1.15.0'`, `L352` `77`) and add test `#25` executing `EQ-LEATH-014` & `EQ-LEATH-015` live (`Trap L5`–`Trap L10`, `41.001264 mm`, `62.812919 mm`, `4.60×` interlock, Zero-Fabrication `unpriced_todo_owner`, `K-08 3×`).

### Sub-Phase `26B-b` — Playwright E2E (`56 -> 57`), `hover-help.spec.ts` & Layer 2 Script `29` (`123 -> 127`, `4/4 PROVED_FAIL`, `28/28` Historical Dirs Untouched!)

1. **Playwright E2E (`56 -> 57`):**
   - Update `packages/app/e2e/hover-help.spec.ts` (`L129-134`) to also select `'production-grading-lacing'`, verify `leather-production-controls` visible, and check hover-help coverage before resetting to `'wallet'` (`732/33`, `0` orphans).
   - Add `packages/app/e2e/w26-leather-production-studio.spec.ts` verifying StudioDrawer -> `'production-grading-lacing'` -> `contoured-belt` (`41.0 mm` stitch diff + SVG preview), `graded-size-run` (Double Bend `4.60×` interlock + Zero-Fabrication BOM), `lacing-spiral-disc` (2-yard splice + spiral disc SVG preview), `fastener-stackup` (PASS vs `bottomed-out` FAIL flip + `mm`/`µm`/`in` parity), reset to `'wallet'` hiding controls, `E-01` offline SW under `COOP`/`COEP`, and `0` console/page/WebGL errors.
2. **Layer 2 Script `29` (`123 -> 127`):**
   - Add `packages/app/handson/scripts/29-w26-leather-production-studio.handson.ts`, `docs/handson/scripts/29-w26-leather-production-studio.md`, and atomic goldens `docs/handson/goldens/29-w26-leather-production-studio/` (`4` steps `29-01..29-04` per `R29` §5: `Contoured Frustum Belt US 36/10°` -> `Graded Size-Run & Double Bend 4.60× Yield + BOM` -> `Edge-Lacing 2-Yard Splice & Spiral Disc CAM` -> reset `'wallet'` zero-drift default).
   - Prove **`4/4 PROVED_FAIL`** via `npm run test:handson:prove-failure -- --script=29`, `0` `window.__*` hooks, `maxDiff <= 0.50%`, and **ALL `28/28` historical golden dirs `01`–`28` `100%` untouched**.

## Non-Goals

- Do not edit `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `scripts/run-lint.mjs`, or any historical golden directory `01`–`28`.
- Do not perform the `1.14.0 -> 1.15.0` package version bump or update Coordinator-Only Stage Close docs (`CURRENT-STATE.md`, `SCORECARD.md`, `CHANGELOG.md`, `MASTER-ROADMAP.md`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-26-track-c.md`:

```bash
npm run verify
npm run test:coverage
npm run manual:audit && npm run manual:build
/usr/bin/time -v npm run lint  # confirm 10 groups < 10.80 s warm, 0 warnings
npx vitest run packages/app/tests/w26-leather-production-studio.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/kernel/tests/w11-group-q-tools.test.ts packages/kernel/tests/boundaries.test.ts
node scripts/check-bundle-size.mjs  # <= 490,000 B Target (<= 495,000 B Hard), 4,633,543 B +0 B WASM, sw.js <= 2,900 B
# Independent C libbrotlienc.so.1 check + 0 rogue chunkCopyBlocks key / 0 unused / 0 OOB + 0 _B[ in 18 HOT_RAYCAST_METHODS
# Local Stryker on both new @sjcad/leather shards (>= 75% kill rate, 0 RuntimeErrors):
npx --workspace=@sjcad/leather stryker run --mutate "src/production/contoured-grading-and-lacing.ts" --concurrency 4
npx --workspace=@sjcad/leather stryker run --mutate "src/production/hide-yield-and-shop-costing.ts" --concurrency 4
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
npm run test:handson:prove-failure -- --script=29
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # ONLY 29-w26-leather-production-studio/*!
git diff --name-only origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/  # must be empty!
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H22-T5` + `H22-T6`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Full-Stack, `Q-01` & `OR-14`/`OR-18` Pass (`H22-T5`):** `npm run verify` passes (`57/57` E2E, `0` warnings, `Q-04 < 10.80 s` across `10` groups), `107` `Q-01` shards (`104` Ph. 2A, `121` pure modules, `18` split files, `60/50/42/58/61/47` floors, both new leather shards `>= 75%` local Stryker / `0` `RuntimeError`s), `52 -> 52` RPCs with `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, Single-Side Worker Guard clean, `OR-14 = 732` / `33`, `OR-18` `manual:audit` `25/25` (`77` `EQ-*`, `"1.15.0"`, preserved `"adr"`, zero-CDN `dist/manual.html`), and `P-18 <= 490,000 B` Target (`<= 495,000 B` Hard Cap, `4,633,543 B` `+0 B` WASM, two-pass catalog clean).
2. **Layer 2 Zero-Drift Pass (`H22-T6`):** Layer 2 passes `127/127` (`29/29` scripts, `maxDiff <= 0.50%`), Script `29` proves `4/4 PROVED_FAIL`, `0` `window.__*` hooks, and all `28/28` historical golden dirs (`01`–`28`) are `100%` untouched.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H22-T5`/`H22-T6` METROLOGY & CONVERSION CERTIFIED PASS are recorded on the PR.
