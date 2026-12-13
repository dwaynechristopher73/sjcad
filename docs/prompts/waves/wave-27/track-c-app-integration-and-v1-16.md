# Wave 27 Phase 27B — Track C (`W27-APP-INTEGRATION-AND-V1-16`, `feat/wave-27-track-c`) — Root Barrel & `108 -> 110`-Shard `Q-01`, `52 -> 52` Worker RPCs (`0` `main.ts`/`cad-client.ts`/`viewport/**` Edits), Contextual Zero-Drift `MachineryPanel` UI, `OR-14` (`732 -> 740` / `33`), `OR-18` (`77 -> 79`, `"1.16.0"`), E2E (`57 -> 58`) & Layer 2 Script `30` (`127 -> 131`)

## Context

- **Role:** `@washington` / `@continental-builder` (Phase 27B Sole Integrator — branched off post-Phase-27A `main` AFTER Stage 0A, Track A, and Track B have all merged).
- **Authority:** [ADR 039](../../../decisions/039-wave-27-v1-16-architecture.md) §4 · [R30](../../../research/R30-wave-27-v1-16-scope.md) §2.2, §3.1, §3.4, §4.3–§4.5, §5 · [A23](../../../analysis/A23-wave-27-p18-headroom-and-v1-16-metrology.md) §1.5, §2.6, §3.1 & Brief `H23-T5` / `H23-T6` · [WAVE-27-MANIFEST.md](./WAVE-27-MANIFEST.md).
- **Zero-Drift & Budget Invariants:** Strictly **`52 -> 52` unchanged `WorkerRequest` variants** (`HlrSourceKind` at `protocol.ts:768`, `HlrPreviewRequestParams` at `L811-817`, `HlrPreviewPayload` at `L841-857`, `GENERATE_HLR_PREVIEW` at `L1631`, `EXPORT_HLR_OR_SETUP_PACKAGE` at `L1636`, `handleGenerateHlrPreview` at `cad.worker.ts:3974`, `handleExportHlrOrSetupPackage` at `cad.worker.ts:4079`), **`0` edits to `main.ts`, `cad-client.ts`, or `viewport/**`**, **`0` extra WebGL draw calls**, Single-Side Worker Guard (`0` runtime `@sjcad/assembly` imports in `packages/app/src/ui/`), **`0.0000%` drift across all `29/29` historical golden dirs `01`–`29`**, **`P-18 <= 490,000 B` Target** (Stretch `<= 488,000 B` / Hard Cap `<= 495,000 B`, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,900 B`, `shop-catalogs-v1.json <= 1,300,000 B`, **`P-01 <= 380 ms` Target / `<= 410 ms` Hard Watch**), mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB), and `e8c435e` `18` `HOT_RAYCAST_METHODS` / `P-11 <= 0.90 ms` / `W25-R4`/`W26-R4` AST soundness preserved.
- **70% Context Valve:** Split cleanly into Sub-Phase `27B-a` (barrel, `110` shards, Worker, UI, catalogs/`OR-14`/`OR-18`, unit tests) and Sub-Phase `27B-b` (Playwright E2E `57 -> 58`, `hover-help.spec.ts`, Layer 2 Script `30` `127 -> 131` + `4/4 PROVED_FAIL`) if context approaches `70%`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w27-track-c` on `feat/wave-27-track-c` off post-27A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 23 files + 1 new golden directory):**
  - `packages/assembly/src/index.ts` *(append `export * from './mechanisms/index.js';` right after `L96`)*
  - `packages/assembly/stryker.config.json` *(`L23`; keep `L28` `"break": 61`!)*
  - `scripts/run-mutation-summary.mjs` *(`L138`)*
  - `.github/workflows/mutation.yml` *(`L1, L12, L461-465, L684`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L519-520, 616, 709, 733, 744, 751, 930, 1539, 1542-1604`)*
  - `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/machinery-panel.ts`, `packages/app/src/styles.css`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/public/knowledge/hover-help-v1.json`
  - `packages/app/tests/w26-leather-production-studio.test.ts` *(`L154` ONLY)*, `packages/app/tests/w27-machinery-mechanisms-bench.test.ts` *(`[NEW]`)*, `packages/app/tests/manual-science-audit.test.ts` *(`L365, L368` + test `#26`)*
  - `docs/manual/04-assemblies-machinery-and-sheet-metal.md`, `docs/manual/06-interchange-and-physical-manufacturing.md`, `docs/manual/README.md`, `docs/manual/formula-registry.json`
  - `packages/app/e2e/hover-help.spec.ts` *(`L185-187`)*, `packages/app/e2e/w27-machinery-mechanisms-bench.spec.ts` *(`[NEW]`)*
  - `packages/app/handson/scripts/30-w27-machinery-mechanisms-bench.handson.ts` *(`[NEW]`)*, `docs/handson/scripts/30-w27-machinery-mechanisms-bench.md` *(`[NEW]`)*, `docs/handson/goldens/30-w27-machinery-mechanisms-bench/` *(`[NEW]` `30-01..30-04`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-27-track-c.md` *(`[NEW]`)*
- **Forbidden:** `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/kernel/src/**`, `scripts/run-lint.mjs`, `packages/cam/src/workholding/probing-and-pickup.ts`, `docs/handson/goldens/01-*`..`29-*`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `wasm/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, `CHANGELOG.md`, `package.json` version bumps).

## Goal

Based on the context above, integrate Option B Industrial Machinery Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Bench end-to-end across `@sjcad/assembly`, `Q-01` (`108 -> 110` shards), `@sjcad/app` Worker (`52 -> 52` RPCs) & contextual zero-drift `MachineryPanel`, `OR-14` (`732 -> 740` / `33`), `OR-18` (`77 -> 79` `EQ-*`, `"1.16.0"`, `26/26`), Playwright E2E (`57 -> 58`), and Layer 2 Script `30` (`127 -> 131`, `4/4 PROVED_FAIL`, `29/29` historical dirs untouched), landing App JS `<= 490,000 B` Target (`<= 495,000 B` Hard Cap) and `P-01 <= 380 ms`.

## Technical Specification

### Sub-Phase `27B-a` — Root Barrel, `110`-Shard `Q-01`, `OR-18` Manual Sync, Worker (`52 -> 52`), Contextual Zero-Drift `MachineryPanel`, `OR-14` (`740`/`33`), Two-Pass Refresh & Unit Tests

1. **Root Barrel (`0` `TS2308`):** Append `export * from './mechanisms/index.js';` right after `packages/assembly/src/index.ts:96`.
2. **`Q-01` `108 -> 110`-Shard Matrix Alignment (`104 -> 106` Ph. 2A modules, `121 -> 123` total mutated files, `19` split files unchanged):**
   - `packages/assembly/stryker.config.json` (`L23`): append `"src/mechanisms/planar-kinematics.ts"` and `"src/mechanisms/bolted-joint-and-shaft-keyway.ts"` (preserve `L28` `"break": 61`!).
   - `scripts/run-mutation-summary.mjs` (`L138`): append `'assembly-mechanisms-kinematics'`, `'assembly-mechanisms-joints'` right after `'assembly-mate-solver-b'`.
   - `.github/workflows/mutation.yml` (`L1, L12, L461-465, L684`): append `assembly-mechanisms-kinematics` and `assembly-mechanisms-joints` matrix entries matching the `@sjcad/assembly` schema and update `108 -> 110` header/dispatch/merge counts.
   - `packages/kernel/tests/w11-group-q-tools.test.ts` (`L519-520, 616, 709, 733, 744, 751, 930, 1539, 1542-1604`): add both new assembly shard IDs and update `104 -> 106` Ph. 2A modules / `108 -> 110` shards / `121 -> 123` mutated files while preserving `L931` `splitFileCount === 19`, `60 / 50 / 44 / 59 / 61 / 47` floors, and `L337` `10` `LINT_GROUPS`.
3. **Off-Thread Worker (`52 -> 52` RPCs, `0` `main.ts`/`cad-client.ts`/`viewport/**` Edits):**
   - Extend `HlrSourceKind` (`packages/app/src/worker/protocol.ts:768`) with `'mechanisms-bench'`, add optional `readonly mechanisms?: MachineryMechanismsRequestParams | undefined` on `HlrPreviewRequestParams` (`L811-817`) and optional `readonly mechanismsReport?: MachineryMechanismsReportPayload | undefined` on `HlrPreviewPayload` (`L841-857`) matching `R30` §3.4.
   - Short-circuit `if (params.source === 'mechanisms-bench')` BEFORE `withHlrTargetShape(...)` inside `handleGenerateHlrPreview` (`cad.worker.ts:3974`) and `handleExportHlrOrSetupPackage` (`cad.worker.ts:4079`) calling pure-TS `@sjcad/assembly` mechanism & joint solvers, rendering inline 1:1 2D SVG schematics, exporting 1:1 AC1015 DXF (`hlr-dxf`) & LightBurn SVG (`hlr-svg`) via existing `exportAc1015Dxf`/`exportLightburnSvg`, and exporting deterministic `K-08 3×` LF-only Markdown engineering calculation sheets via `machining-setup-package` (`0` OCCT calls, `P-13 = 0`, `pmi3dScene: undefined` -> `0` extra WebGL draw calls!).
4. **Contextual Zero-Drift `MachineryPanel` (`packages/app/src/ui/machinery-panel.ts` & `packages/app/src/styles.css`):**
   - Add `onChange` callback to `this.#hlrSourceSelect` (`L646`) toggling `this.#mechanismsControlsEl.hidden = this.#hlrSourceSelect.value !== 'mechanisms-bench'`, mount `[hidden]` `data-testid="mach-mechanisms-controls"` right after `createStudioRow(this.#hlrSourceSelect)` (`L810`), and add `.mach-mechanisms-controls[hidden] { display: none; }` alongside `styles.css:1646` (guaranteeing `0.0000%` drift across all `29/29` historical golden dirs `01`–`29`!).
   - Controls: `mach-mech-mode`, `mach-mech-cam-law`, `mach-mech-crank-rpm`, `mach-mech-bolt-class`, `mach-mech-bolt-lube`, `mach-mech-bolt-load-n`, `mach-mech-shaft-dia-mm` (synced in `#applyDisplayUnit` `L858-902` for `0.000 µm` `mm`/`µm`/`in` round-trip parity), and `mach-mech-shaft-torque-nm`. Ensure `#collectHlrParams` (`L904-970`) passes `views: views.length > 0 ? views : ['front']` when `mechanisms-bench` is active so `main.ts:2486` always passes unmodified, and render `hlr.mechanismsReport` diagnostics in `render()` (`L1244-1327`).
   - Enforce Single-Side Worker Guard (`0` runtime `@sjcad/assembly` imports in `packages/app/src/ui/` — `type`-only imports!).
5. **Catalogs, `OR-14` (`732 -> 740` / `33`) & Mandatory Two-Pass Refresh (`e953436` Discipline):**
   - In `packages/app/public/knowledge/shop-catalogs-v1.json`: append `{ value: 'mechanisms-bench', label: 'Mechanisms, Cam & Bolted-Joint / Shaft-Keyway Bench' }` to `uiSelectOptions['mach-hlr-source']`, add `uiSelectOptions['mach-mech-mode']`, `['mach-mech-cam-law']`, `['mach-mech-bolt-class']`, `['mach-mech-bolt-lube']` (`+0 B` prod JS), and run the mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` refresh (`chunkCopyBlocksMain`/`chunkCopyBlocksWorker` ONLY, `0` rogue keys, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, `shop-catalogs-v1.json <= 1,300,000 B`, `e8c435e` `18` `HOT_RAYCAST_METHODS` + `W25-R4`/`W26-R4` intact).
   - In `packages/app/public/knowledge/hover-help-v1.json`: add the `8` lexicographic static `OR-14` entries (`mach-mech-{bolt-class,bolt-load-n,bolt-lube,cam-law,crank-rpm,mode,shaft-dia-mm,shaft-torque-nm}`, `category: "Machinery & Sheet Metal"`, `0` `M*` jargon, `732 -> 740` / `33` prefixes).
   - Relax `packages/app/tests/w26-leather-production-studio.test.ts:154` (`toBeGreaterThanOrEqual(732)`) and create `packages/app/tests/w27-machinery-mechanisms-bench.test.ts` locking `740/33`, `52 -> 52` RPCs, Single-Side Worker Guard, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0.000 µm` `mm`/`µm`/`in` parity, and Worker round-trip across all `4` modes + DXF/SVG/Markdown export (`K-08 3×`, `P-13 = 0`).
6. **`OR-18` Platform & Science Manual Sync (`77 -> 79` `EQ-*`, `"1.16.0"`, `25 -> 26` Audit Tests, `+0 B` `P-18`):**
   - Append Section `## 7` (`EQ-ASSY-006`, `EQ-ASSY-007`, `Trap M4`–`M9`) to `docs/manual/04-assemblies-machinery-and-sheet-metal.md` right after `## 6` and cross-link in `docs/manual/06-interchange-and-physical-manufacturing.md` & `docs/manual/README.md`.
   - Bump `docs/manual/formula-registry.json` (`"platformVersion": "1.16.0"`, **strictly preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`**) and append `EQ-ASSY-006` & `EQ-ASSY-007` (`77 -> 79`).
   - Update `packages/app/tests/manual-science-audit.test.ts` (`L365` `'1.16.0'`, `L368` `79`) and add test `#26` executing `EQ-ASSY-006` & `EQ-ASSY-007` live (`Trap M4`–`M9`, `41.752205°` 4-bar $\mu_{\min}$, `61.370286 mm` offset stroke, `-2.004599 mm` cam undercut, `125.00%` dry-vs-moly over-yield, `14.301159 mm` Al thread stripping, `2.260845°/m` shaft wind-up & `2.3736×` Al hub crushing, `K-08 3×`).

### Sub-Phase `27B-b` — Playwright E2E (`57 -> 58`), `hover-help.spec.ts` & Layer 2 Script `30` (`127 -> 131`, `4/4 PROVED_FAIL`, `29/29` Historical Dirs Untouched!)

1. **Playwright E2E (`57 -> 58`):**
   - Update `packages/app/e2e/hover-help.spec.ts` (`L185-187`) to also select `mach-hlr-source = 'mechanisms-bench'`, verify `mach-mechanisms-controls` visible, check hover-help coverage, and reset to `'active-document'` (`740/33`, `0` orphans).
   - Add `packages/app/e2e/w27-machinery-mechanisms-bench.spec.ts` verifying MachineryPanel -> Tab 3 (`mach-tab-hlr`) -> `'mechanisms-bench'` -> `four-bar` (`41.75°` $\mu_{\min}$ + SVG coupler locus), `crank-slider`, `radial-cam` (cycloidal + DXF/SVG export), `bolted-joint-shaft` (moly over-yield & Al hub crushing + `mm`/`µm`/`in` parity + Markdown calc sheet export), reset to `'active-document'` hiding controls, `E-01` offline SW under `COOP`/`COEP`, and `0` console/page/WebGL errors.
2. **Layer 2 Script `30` (`127 -> 131`):**
   - Add `packages/app/handson/scripts/30-w27-machinery-mechanisms-bench.handson.ts`, `docs/handson/scripts/30-w27-machinery-mechanisms-bench.md`, and atomic goldens `docs/handson/goldens/30-w27-machinery-mechanisms-bench/` (`4` steps `30-01..30-04` per `R30` §5: `Grashof 4-Bar Linkage` -> `Radial Disc Cam (Cycloidal)` -> `Bolted Joint & Shaft-Keyway Bench` -> reset `'active-document'` zero-drift default).
   - Prove **`4/4 PROVED_FAIL`** via `npm run test:handson:prove-failure -- --script=30`, `0` `window.__*` hooks, `maxDiff <= 0.50%`, and **ALL `29/29` historical golden dirs `01`–`29` `100%` untouched**.

## Non-Goals

- Do not edit `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `scripts/run-lint.mjs`, `packages/cam/src/workholding/probing-and-pickup.ts`, or any historical golden directory `01`–`29`.
- Do not perform the `1.15.0 -> 1.16.0` package version bump or update Coordinator-Only Stage Close docs (`CURRENT-STATE.md`, `SCORECARD.md`, `CHANGELOG.md`, `MASTER-ROADMAP.md`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-27-track-c.md`:

```bash
npm run verify
npm run test:coverage
npm run manual:audit && npm run manual:build
/usr/bin/time -v npm run lint  # confirm 10 groups < 10.80 s warm, 0 warnings
npx vitest run packages/app/tests/w27-machinery-mechanisms-bench.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/kernel/tests/w11-group-q-tools.test.ts packages/kernel/tests/boundaries.test.ts
node scripts/check-bundle-size.mjs  # <= 490,000 B Target (<= 495,000 B Hard), 4,633,543 B +0 B WASM, sw.js <= 2,900 B
# Independent C libbrotlienc.so.1 check + shop-catalogs-v1.json <= 1,300,000 B + 0 rogue keys / 0 unused b / 0 dead .o/.s / 0 OOB + 0 _B[ in 18 HOT_RAYCAST_METHODS + P-01 <= 380 ms & P-11 <= 0.90 ms
# Local Stryker on both new @sjcad/assembly shards (>= 78% kill rate, 0 RuntimeErrors):
npx --workspace=@sjcad/assembly stryker run --mutate "src/mechanisms/planar-kinematics.ts" --concurrency 4
npx --workspace=@sjcad/assembly stryker run --mutate "src/mechanisms/bolted-joint-and-shaft-keyway.ts" --concurrency 4
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
npm run test:handson:prove-failure -- --script=30
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # ONLY 30-w27-machinery-mechanisms-bench/*!
git diff --name-only origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/  # must be empty!
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H23-T5` + `H23-T6`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Full-Stack, `Q-01` & `OR-14`/`OR-18` Pass (`H23-T5`):** `npm run verify` passes (`58/58` E2E, `0` warnings, `Q-04 < 10.80 s` across `10` groups), `110` `Q-01` shards (`106` Ph. 2A modules, `123` mutated files, `19` split files, `60/50/44/59/61/47` floors, both new assembly shards `>= 78%` local Stryker / `0` `RuntimeError`s), `52 -> 52` RPCs with `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, Single-Side Worker Guard clean, `OR-14 = 740` / `33`, `OR-18` `manual:audit` `26/26` (`79` `EQ-*`, `"1.16.0"`, preserved `"adr"`, zero-CDN `dist/manual.html`), and `P-18 <= 490,000 B` Target (`<= 495,000 B` Hard Cap, `4,633,543 B` `+0 B` WASM, `shop-catalogs-v1.json <= 1,300,000 B`, `P-01 <= 380 ms`, two-pass catalog clean).
2. **Layer 2 Zero-Drift Pass (`H23-T6`):** Layer 2 passes `131/131` (`30/30` scripts, `maxDiff <= 0.50%`), Script `30` proves `4/4 PROVED_FAIL`, `0` `window.__*` hooks, and all `29/29` historical golden dirs (`01`–`29`) are `100%` untouched.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H23-T5`/`H23-T6` METROLOGY & CONVERSION CERTIFIED PASS are recorded on the PR.
