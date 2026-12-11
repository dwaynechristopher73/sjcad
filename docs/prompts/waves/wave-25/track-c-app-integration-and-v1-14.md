# Wave 25 Phase 25B — Track C (`W25-APP-INTEGRATION-AND-V1-14`, `feat/wave-25-track-c`) — Root Barrel & `103 -> 105`-Shard `Q-01`, `52 -> 52` Worker RPCs (`0` `main.ts`/`cad-client.ts`/`viewport/**` Edits), Contextual Zero-Drift `HorologyPanel` UI, `OR-14` (`716 -> 724` / `33`), `OR-18` (`73 -> 75`, `"1.14.0"`), E2E (`55 -> 56`) & Layer 2 Script `28` (`119 -> 123`)

## Context

- **Role:** `@washington` / `@continental-builder` (Phase 25B Sole Integrator — branched off post-Phase-25A `main` AFTER Stage 0A, Track A, and Track B have all merged).
- **Authority:** [ADR 037](../../../decisions/037-wave-25-v1-14-architecture.md) §4 · [R28](../../../research/R28-wave-25-v1-14-scope.md) §2.2, §3.1, §3.4, §4.3–§4.5, §5 · [A21](../../../analysis/A21-wave-25-p18-headroom-and-v1-14-metrology.md) §1.4, §2.5, §3.1 & Brief `H21-T5` / `H21-T6` · [WAVE-25-MANIFEST.md](./WAVE-25-MANIFEST.md).
- **Zero-Drift & Budget Invariants:** Strictly **`52 -> 52` unchanged `WorkerRequest` variants** (`HorologyFitsRequestParams` at `protocol.ts:933`, `HorologyFitsPayload` at `protocol.ts:946`, `handleEvaluateHorologyFits` at `cad.worker.ts:4797`), **`0` edits to `main.ts`, `cad-client.ts`, or `viewport/**`**, **`0` extra WebGL draw calls**, Single-Side Worker Guard (`0` runtime `@sjcad/horology` imports in `packages/app/src/ui/`), **`0.0000%` drift across all `27/27` historical golden dirs `01`–`27`**, **`P-18 <= 490,000 B` Target** (Stretch `<= 488,000 B` / Hard Cap `<= 495,000 B`, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,900 B`), mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys, `0` unused, `0` OOB), and `e8c435e` `18` `HOT_RAYCAST_METHODS` / `P-11 <= 0.90 ms` preserved.
- **70% Context Valve:** Split cleanly into Sub-Phase `25B-a` (barrel, `105` shards, Worker, UI, catalogs/`OR-14`/`OR-18`, unit tests) and Sub-Phase `25B-b` (Playwright E2E `55 -> 56`, `hover-help.spec.ts`, Layer 2 Script `28` `119 -> 123` + `4/4 PROVED_FAIL`) if context approaches `70%`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w25-track-c` on `feat/wave-25-track-c` off post-25A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT):**
  - `packages/horology/src/index.ts`
  - `packages/horology/stryker.config.json` *(`L17-23`; keep `L27` `"break": 41`!)*
  - `scripts/run-mutation-summary.mjs` *(`L120`)*
  - `.github/workflows/mutation.yml` *(`L1, L12, L416-425, L664`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L515-516, 696-697, 725, 736, 743, 768-770, 906, 1515, 1518-1580`)*
  - `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/horology-panel.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/public/knowledge/hover-help-v1.json`
  - `packages/app/tests/w24-workholding-and-probing.test.ts` *(`L172` ONLY)*, `packages/app/tests/w25-horology-chronometry.test.ts` *(`[NEW]`)*, `packages/app/tests/manual-science-audit.test.ts` *(`L327, L330` + test #24)*
  - `docs/manual/05-horology-gears-fits-and-kinematics.md`, `docs/manual/README.md`, `docs/manual/formula-registry.json`
  - `packages/app/e2e/hover-help.spec.ts` *(`L196-200`)*, `packages/app/e2e/w25-horology-chronometry.spec.ts` *(`[NEW]`)*
  - `packages/app/handson/scripts/28-w25-horology-chronometry.handson.ts` *(`[NEW]`)*, `docs/handson/scripts/28-w25-horology-chronometry.md` *(`[NEW]`)*, `docs/handson/goldens/28-w25-horology-chronometry/` *(`[NEW]` `28-01..28-04`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-25-track-c.md` *(`[NEW]`)*
  - *(Conditional ONLY if `app-src` breaches `10.80 s` warm per `A21` §3.1: `scripts/run-lint.mjs` `app-src -> app-src-ui + app-src-core` with desktop cap `<= 9`; otherwise untouched!)*
- **Forbidden:** `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/kernel/src/**`, `docs/handson/goldens/01-*`..`27-*`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `wasm/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, `CHANGELOG.md`, `package.json` version bumps).

## Goal

Integrate Option B Horology Chronometry end-to-end across `@sjcad/horology`, `Q-01` (`103 -> 105` shards), `@sjcad/app` Worker (`52 -> 52` RPCs) & contextual zero-drift `HorologyPanel`, `OR-14` (`716 -> 724` / `33`), `OR-18` (`73 -> 75` `EQ-*`, `"1.14.0"`, `24/24`), Playwright E2E (`55 -> 56`), and Layer 2 Script `28` (`119 -> 123`, `4/4 PROVED_FAIL`, `27/27` historical dirs untouched), landing App JS `<= 490,000 B` Target (`<= 495,000 B` Hard Cap).

## Technical Specification

### Sub-Phase `25B-a` — Root Barrel, `105`-Shard `Q-01`, `OR-18` Manual Sync, Worker (`52 -> 52`), Contextual Zero-Drift `HorologyPanel`, `OR-14` (`724`/`33`), Two-Pass Refresh & Unit Tests

1. **Root Barrel (`0` `TS2308`):** Re-export `export * from './chronometry/index.js';` in `packages/horology/src/index.ts`.
2. **`Q-01` `103 -> 105`-Shard Matrix Alignment (`0` new `@anchor` splits, `117 -> 119` pure modules):**
   - `packages/horology/stryker.config.json` (`L17-23`): append `"src/chronometry/mainspring-barrel.ts"` and `"src/chronometry/balance-escapement-chronometry.ts"` (preserve `L27` `"break": 41`!).
   - `scripts/run-mutation-summary.mjs` (`L120`): update horology shards to `['horology-pure', 'horology-pmi-link', 'horology-mainspring-barrel', 'horology-chronometry-escapement']`.
   - `.github/workflows/mutation.yml` (`L1, L12, L416-425, L664`): append `horology-mainspring-barrel` and `horology-chronometry-escapement` matrix entries matching the exact `horology-pmi-link` schema and update `103 -> 105` header/summary shard counts (`L1, L12, L664`).
   - `packages/kernel/tests/w11-group-q-tools.test.ts` (`L515-516, 696-697, 725, 736, 743, 768-770, 906, 1515, 1518-1580`): add both new horology shard IDs and update `103 -> 105` shards / `117 -> 119` pure modules while preserving `60 / 50 / 42 / 41 / 61 / 46` floors.
3. **Off-Thread Worker (`52 -> 52` RPCs, `0` `main.ts`/`cad-client.ts`/`viewport/**` Edits):**
   - Add optional `readonly chronometry?: HorologyChronometryRequestParams | undefined` on `HorologyFitsRequestParams` (`packages/app/src/worker/protocol.ts:933`) and optional `readonly chronometry?: HorologyChronometryPayload | undefined` on `HorologyFitsPayload` (`protocol.ts:946`) matching `R28` §3.4.
   - Handle `params.chronometry?.enabled` inside `handleEvaluateHorologyFits` (`packages/app/src/worker/cad.worker.ts:4797`) using `@sjcad/horology` chronometry solvers (`P-13 = 0`, `K-08 3×` deterministic).
4. **Contextual Zero-Drift `HorologyPanel` (`packages/app/src/ui/horology-panel.ts`):**
   - Mount `[hidden]` `data-testid="horo-chronometry-controls"` inside `gearsPane`; reveal ONLY when `horo-part-kind === 'chronometry-bench'` (default remains `'watch-wheel'`, guaranteeing `0.0000%` drift on `11-w7-horology-workbench`, `15-w12`, and all `27/27` historical dirs!).
   - Controls: `horo-chrono-preset`, `horo-chrono-alloy`, `horo-chrono-hairspring`, `horo-chrono-barrel-id`, `horo-chrono-poise-um`, `horo-chrono-beat-error-ms`, `horo-chrono-lift-angle-deg`, and `horo-eval-chronometry-btn` dispatching through existing `callbacks.onEvaluateFits(...)` (`main.ts:2689` untouched!).
   - Bind `horo-chrono-barrel-id` in `#applyDisplayUnit` (`L512-541`) for `0.000 µm` `mm`/`µm`/`in` round-trip parity; export pure `validateHorologyChronometryInput()` & `formatChronometrySummary()`; enforce Single-Side Worker Guard (`0` runtime `@sjcad/horology` imports in `packages/app/src/ui/`).
5. **Catalogs, `OR-14` (`716 -> 724` / `33`) & Mandatory Two-Pass Refresh (`e953436` Discipline):**
   - In `packages/app/public/knowledge/shop-catalogs-v1.json`: append `{ value: 'chronometry-bench', label: 'Chronometry & Mainspring Bench' }` to `uiSelectOptions['horo-part-kind']`, add `uiSelectOptions['horo-chrono-preset']`, `['horo-chrono-alloy']`, `['horo-chrono-hairspring']` (`+0 B` prod JS), and run the mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` refresh (`chunkCopyBlocksMain`/`chunkCopyBlocksWorker` ONLY, `0` rogue `chunkCopyBlocks` key, `0` unused, `0` OOB, `e8c435e` `18` `HOT_RAYCAST_METHODS` intact).
   - In `packages/app/public/knowledge/hover-help-v1.json`: add the `8` lexicographic static `OR-14` entries (`horo-chrono-{alloy,barrel-id,beat-error-ms,hairspring,lift-angle-deg,poise-um,preset}`, `horo-eval-chronometry-btn`, `category: "Horology"`, `0` `M*` jargon, `716 -> 724` / `33` prefixes).
   - Relax `packages/app/tests/w24-workholding-and-probing.test.ts:172` (`toBeGreaterThanOrEqual(716)`) and create `packages/app/tests/w25-horology-chronometry.test.ts` locking `724/33`, `52 -> 52` RPCs, Single-Side Worker Guard, `0` edits to `main.ts`/`viewport/**`, `mm`/`µm`/`in` parity, and Worker round-trip (`K-08 3×`, `P-13 = 0`).
6. **`OR-18` Platform & Science Manual Sync (`73 -> 75` `EQ-*`, `"1.14.0"`, `23 -> 24` Audit Tests, `+0 B` `P-18`):**
   - Append Section `## 6` (`EQ-HORO-010`, `EQ-HORO-011`) to `docs/manual/05-horology-gears-fits-and-kinematics.md` and sync `docs/manual/README.md`.
   - Bump `docs/manual/formula-registry.json` (`"platformVersion": "1.14.0"`, preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"` per `manual-science-audit.test.ts:328`) and append `EQ-HORO-010` & `EQ-HORO-011` (`73 -> 75`).
   - Update `packages/app/tests/manual-science-audit.test.ts` (`L327` `'1.14.0'`, `L330` `75`) and add test #24 executing `EQ-HORO-010` & `EQ-HORO-011` live (`Trap H1`–`Trap H6`, `K-08 3×`).

### Sub-Phase `25B-b` — Playwright E2E (`55 -> 56`), `hover-help.spec.ts` & Layer 2 Script `28` (`119 -> 123`, `4/4 PROVED_FAIL`, `27/27` Historical Dirs Untouched!)

1. **Playwright E2E (`55 -> 56`):**
   - Update `packages/app/e2e/hover-help.spec.ts` (`L196-200`) to also visit `horo-part-kind = 'chronometry-bench'` (`724/33`, `0` orphans).
   - Add `packages/app/e2e/w25-horology-chronometry.spec.ts` verifying Horology Chronometry Bench (`HG-3` `18,000 vph` & `wrist-28k8` `28,800 vph`, Bessel `J_1` poise null `~220°`, COSC pass/fail flip at `poise = 5 µm` / `beatError = 1.8 ms`, `mm`/`µm`/`in` unit toggle parity, reset to `'watch-wheel'` hiding controls, `E-01` offline SW under `COOP`/`COEP`, `0` console/page/WebGL errors).
2. **Layer 2 Script `28` (`119 -> 123`):**
   - Add `packages/app/handson/scripts/28-w25-horology-chronometry.handson.ts`, `docs/handson/scripts/28-w25-horology-chronometry.md`, and atomic goldens `docs/handson/goldens/28-w25-horology-chronometry/` (`4` steps `28-01..28-04` per `R28` §5: `HG-3` `18k` PASS -> `wrist-28k8` `28.8k` PASS -> `Trap H3`/`H4`/`H5` fault injection FAIL banner & timing sheet -> reset `'watch-wheel'` zero-drift default).
   - Prove **`4/4 PROVED_FAIL`** via `prove-failure --script=28`, `0` `window.__*` hooks, `maxDiff <= 0.50%`, and **ALL `27/27` historical golden dirs `01`–`27` `100%` untouched**.

## Non-Goals

- Do not edit `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, or any historical golden directory `01`–`27`.
- Do not perform the `1.13.0 -> 1.14.0` package version bump or update Coordinator-Only Stage Close docs (`CURRENT-STATE.md`, `SCORECARD.md`, `CHANGELOG.md`, `MASTER-ROADMAP.md`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-25-track-c.md`:

```bash
npm run verify
npm run test:coverage
npm run manual:audit && npm run manual:build
/usr/bin/time -v npm run lint  # confirm 9 groups < 10.8 s warm, 0 warnings
npx vitest run packages/app/tests/w25-horology-chronometry.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/kernel/tests/w11-group-q-tools.test.ts packages/kernel/tests/boundaries.test.ts
node scripts/check-bundle-size.mjs  # <= 490,000 B Target (<= 495,000 B Hard), 4,633,543 B +0 B WASM, sw.js <= 2,900 B
# Independent C libbrotlienc.so.1 check + 0 rogue chunkCopyBlocks key / 0 unused / 0 OOB + 0 _B[ in 18 HOT_RAYCAST_METHODS
# Local Stryker on both new @sjcad/horology shards (>= 75% kill rate, 0 RuntimeErrors)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
npm run test:handson:prove-failure -- --script=28
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # ONLY 28-w25-horology-chronometry/*!
git diff --name-only origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/  # must be empty!
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H21-T5` + `H21-T6`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Full-Stack, `Q-01` & `OR-14`/`OR-18` Pass (`H21-T5`):** `npm run verify` passes (`56/56` E2E, `0` warnings), `105` `Q-01` shards (`119` pure modules, `60/50/42/41/61/46` floors, both new horology shards `>= 75%` local Stryker / `0` `RuntimeError`s), `52 -> 52` RPCs with `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, Single-Side Worker Guard clean, `OR-14 = 724` / `33`, `OR-18` `manual:audit` `24/24` (`75` `EQ-*`, `"1.14.0"`, zero-CDN `dist/manual.html`), and `P-18 <= 490,000 B` Target (`<= 495,000 B` Hard Cap, `4,633,543 B` `+0 B` WASM, two-pass catalog clean).
2. **Layer 2 Zero-Drift Pass (`H21-T6`):** Layer 2 passes `123/123` (`28/28` scripts, `maxDiff <= 0.50%`), Script `28` proves `4/4 PROVED_FAIL`, `0` `window.__*` hooks, and all `27/27` historical golden dirs (`01`–`27`) are `100%` untouched.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H21-T5`/`H21-T6` METROLOGY & CONVERSION CERTIFIED PASS are recorded on the PR.
