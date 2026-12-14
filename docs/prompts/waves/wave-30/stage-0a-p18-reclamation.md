# Wave 30 Stage 0A — `W30-STAGE0A-P18-RECLAMATION` (`chore/wave-30-seam-prep`) — Mandatory Lean `P-18` Reclamation (`<= 482,500 B` Hard Cap / `<= 480,000–482,000 B` Target, `W30-R1a` `89 -> 92` Three Genuinely Unexternalized Domain Tables/Strings + `L5280-5283` Chaining Refactor, `W30-R2..W30-R4` incl. `L1816/L2007 -> 1_320_000`), Paired Dual-Backend `P-11` Telemetry (`auto <= 0.60 ms` & `smallest <= 1.00 ms` Watch / `<= 1.25 ms` Env), `shop-catalogs-v1.json <= 1,260,000 B`, `P-01 <= 380 ms`, `+0 B` Frozen WASM & `139/139` Layer 2 `01`–`32` `0.0000%` Drift

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 30 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 042](../../../decisions/042-wave-30-v1-19-architecture.md) §1 · [A26](../../../analysis/A26-wave-30-p18-headroom-and-v1-19-metrology.md) §1–§2 & Brief `H26-T1` · [WAVE-30-MANIFEST.md](./WAVE-30-MANIFEST.md).
- **Why Stage 0A Is Mandatory (`A26` §1.2–§1.4):**
  1. **Insufficient `P-18` Reserve Below Stretch/Target:** At `v1.18.0` (`d857948` / `d5cbcf3`), App JS Brotli `q=11` is **`486,627 B / 500,000 B`** (`cad.worker` `334,183 B`, `index` `129,571 B`, `occt-wasm` wrapper `22,873 B`) — only `1,873 B` below `488,500 B` Stretch and `3,373 B` below `490,000 B` Target (`13,373 B` reserve vs `500,000 B`). Wave 30 Option C (`@sjcad/cam` two-engine trochoidal/RCTF/deflection/SLD + SVG/NC/DRO + `CamPanel`) projects `+3,500 to +5,500 B` gross Br11; skipping Stage 0A pushes Track C directly to `~490.1–492.1 KB`, breaching BOTH Stretch and Target. Reclaiming `-4,200 to -7,200 B` upfront lands `<= 480–482 KB` (`>= 17,500 B` reserve) while keeping `occt-wasm@5.18.6-sjcad.3` frozen at `4,633,543 B` (`NO STAGE 0B REQUIRED`).
  2. **Catalog Ceiling Harmonization (`w12-stage0-catalog-hydration.test.ts:1813,1816,2003,2007`):** With `shop-catalogs-v1.json` already at `1,195,827 B` (`64,173 B` below `1,260,000 B`), harmonizing BOTH `L1813/L1816` and `L2003/L2007` from `1_260_000` to **`1_320_000`** prevents a mid-Track-C assertion cliff while `H26-T1` enforces strictly `<= 1,260,000 B` for Stage 0A and `H26-T4`/`H26-T6` enforce `<= 1,320,000 B` for Track C & Release (`280 KB` below the `1,600,000 B` split trigger).
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/domain `.ts`, `shop-catalogs-v1.json <= 1,260,000 B`, `P-01 <= 380 ms` Target (`<= 410 ms` Watch), paired `P-11` (`auto <= 0.60 ms` Target / `<= 0.85 ms` Hard AND `smallest <= 1.00 ms` Watch / `<= 1.25 ms` XWayland Envelope + `0` `_B[` across all `21` `HOT_RAYCAST_METHODS`), `0.0000%` pixel drift across ALL `32/32` historical Layer 2 golden dirs (`01`–`32`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w30-stage0a` on `chore/wave-30-seam-prep` off post-plan `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 21 files):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,horology-panel,cam-panel,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/2026-12-14-wave-30-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/src/main.ts`, `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `scripts/check-bundle-size.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Based on the context above, reclaim `-4,200 to -7,200 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 480,000–482,000 B` Target** (**`<= 482,500 B` Hard Cap**, `>= 17,500 B` reserve vs `500,000 B`), expand `W15_STATIC_TABLE_SPECS` **`89 -> 92`** (`W30-R1a`, externalizing the `3` genuinely unexternalized live zero-init-deref domain tables/strings + mandatory `L5280-5283` `dialects.ts` chaining refactor while excluding already-externalized, `extraEmptyArrays`, tree-shaken, and all `10` banned tables), harmonize `w12-stage0-catalog-hydration.test.ts:1813,1816,2003,2007` (`1_260_000 -> 1_320_000`), keep `shop-catalogs-v1.json <= 1,260,000 B` (`0` rogue/unused/dead/OOB), keep `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`) and `dist/sw.js <= 2,800 B`, verify live `P-01 <= 380 ms` and paired `P-11` (`auto <= 0.60 ms` & `smallest <= 1.00 ms` Watch / `<= 1.25 ms` env, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`), keep ALL `W25-R4`–`W29-R4` AST soundness tests green, and pass `139/139` Layer 2 (`01`–`32`) with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W30-R1a`, `W30-R2..W30-R4`, `A26` §1.4) until every target and hard cap is cleared:

1. **`W30-R1a` — ALL `3` Genuinely Unexternalized Live Zero-Init-Deref Domain Tables/Strings + `L5280-5283` Chaining Refactor (`-250 to -500 B`, `89 -> 92` `W15_STATIC_TABLE_SPECS`, `0` domain `.ts` edits, `0` tables in `packages/leather/src/forming/`):**
   - Append strictly these `3` genuinely unexternalized live zero-init-deref specs (`1,146 B` raw) after `packages/app/knowledge-pack-vite-plugin.ts:1366`:
     1. `PARAMETER_UNIT_DEFINITIONS` (`packages/kernel/src/parameters/parameter-types.ts:102-111`, `kind: 'object'`, `sectionKey: 'parameterUnitDefinitions'`, `647 B`)
     2. `ISO_3159_NON_ACCREDITATION_DISCLAIMER` (`packages/horology/src/chronometry/balance-escapement-chronometry.ts:42-43`, `kind: 'string'`, `sectionKey: 'iso3159Disclaimer'`, `275 B`)
     3. `OR08_DEFAULT_OWNER_NOTE` (`packages/cam/src/posts/dialects.ts:33-34`, `kind: 'string'`, `sectionKey: 'or08DefaultOwnerNote'`, `224 B`)
   - **MANDATORY `knowledge-pack-vite-plugin.ts:5280-5283` Chaining Refactor:** Refactor the `/packages/cam/src/posts/dialects.ts` early-return branch in `transform()` so it chains `externalizeStaticTableForId(externalizeCamDialectDescriptors(code), clean)` before returning (preventing `L5282` from bypassing `L5292` for `OR08_DEFAULT_OWNER_NOTE`).
   - **Explicitly exclude (zero duplicate externalization):**
     - `m34c-drafts.ts`'s `3` preset arrays (`UI_MOLD_COMP_QUICK_PRESETS`, `UI_ISO_METRIC_THREAD_PRESETS`, `UI_CASTING_DRAFT_PRESETS`) — ALREADY externalized via `W14-S1` `externalizeUiDraftPresets()` (`knowledge-pack-vite-plugin.ts:1479-1503`, `L5289-5290`, `w12:664-678`).
     - Existing `W15_STATIC_TABLE_SPECS::extraEmptyArrays` entries — `CAM_TOOL_OPTIONS` / `CAM_MATERIAL_OPTIONS` / `CAM_STRATEGY_OPTIONS` / `CAM_WCS_OPTIONS` (`L862`) and `UI_SCALE_QUICK_PRESETS` (`L875-877`) (never duplicate as standalone specs).
     - Tree-shaken Wave 28 tables (`CASE_ROTOR_WORKBENCH_PRESETS`, `DEFAULT_SWEEP_DEPTHS_M`) and all `10` permanently banned tables (`w12-stage0-catalog-hydration.test.ts:1238-1250`). Note: `packages/leather/src/forming/` has `0` externalizable static tables.
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1230` (`expect(W15_STATIC_TABLE_SPECS).toHaveLength(92)`) and add 1:1 Node-parity assertions for `parameterUnitDefinitions`, `iso3159Disclaimer`, and `or08DefaultOwnerNote` (verifying `dialects.ts` chained transform emits `or08DefaultOwnerNote` hydration cleanly).
2. **`W30-R2` — `cad.worker.ts` Cold Handler Compaction — Primary Worker Lever (`-2,000 to -3,200 B`):**
   - Consolidate repeated cold handler validation, error-mapping, summary/report builders, and `Float32Array` overlay assembly boilerplate across Wave 24–29 handlers (`evaluateHorologyCaseRotorForWorker`, `handleBuildLeatherPattern`, `handleGenerateCamToolpath`, `handlePostProcessCamProgram`, `evaluateMachineryMechanismsForWorker`) inside `packages/app/src/worker/cad.worker.ts` (`340,510 B` / `9,191 L`, `68.67%` of App JS) into compact internal cold helpers (`52 -> 52` unchanged Worker RPCs, `0` protocol edits, `0` domain edits, `K-08` determinism preserved).
3. **`W30-R3` — Cold UI Panel Consolidation — Primary UI Lever (`-1,700 to -2,800 B`):**
   - Consolidate cold UI panels (`studio-drawer.ts` `93,857 B`, `machinery-panel.ts` `63,434 B`, `m3-construct-drafts.ts` `60,924 B`, `property-manager-construct.ts` `60,401 B`, `property-manager.ts` `49,129 B`, `cam-panel.ts` `38,703 B`, and sibling cold panels) via safe closure/helper/DOM-builder/unit-sync deduplication onto `packages/app/src/ui/panel-helpers.ts` (`0` edits to `main.ts`/`viewport/**`/`styles.css`, strictly preserving `cam-panel.ts:518` `const isWh = this.#stratSel.value === 'workholding-and-probing';`, `studio-drawer.ts` `isProd`, `horology-panel.ts` `isChrono`, and `0.0000%` drift on `01`–`32`).
4. **`W30-R4` — Safe AST Packing, Mandatory Two-Pass Catalog Refresh (`e953436` Discipline), `L1816`/`L2007` Cap Harmonization & Paired `P-11` Telemetry (`-250 to -700 B`):**
   - Harmonize `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1813,1816` AND `L2003,L2007` (`1_260_000 -> 1_320_000`, Reconciliation `#4`).
   - Strictly preserve `HOT_RAYCAST_METHODS` (`21` methods at `knowledge-pack-vite-plugin.ts:1604-1626`), `PROP_ACCESS_MIN_LEN = 5` (`L1718`), `if (role !== 'main')` (`L2095`), and ALL `W25-R4`–`W29-R4` AST soundness tests (optional safe worker-only AST packing refinement if needed to beat `<= 482,500 B`).
   - Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` into `shop-catalogs-v1.json`, and run Pass 2 production build (`0` rogue `chunkCopyBlocks` key, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, `shop-catalogs-v1.json <= 1,260,000 B`).
   - Log paired live `P-11` measurements on the identical Stage 0A build under BOTH `SJCAD_HEADED_MONITOR=auto` (`<= 0.60 ms` Target / `<= 0.85 ms` Hard) AND default `SJCAD_HEADED_MONITOR=smallest` (`<= 1.00 ms` Watch / `<= 1.25 ms` XWayland Envelope), plus `P-01 <= 380 ms`.

## Non-Goals

- Do not add Wave 30 CAM features, `Q-01` floor edits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not duplicate already-externalized `externalizeUiDraftPresets()` tables (`m34c-drafts.ts`), `extraEmptyArrays` (`CAM_*_OPTIONS`, `UI_SCALE_QUICK_PRESETS`), tree-shaken tables (`CASE_ROTOR_WORKBENCH_PRESETS`, `DEFAULT_SWEEP_DEPTHS_M`), or any of the `10` permanently banned tables.
- Do not split beyond `3` `.js` assets, weaken `scripts/check-bundle-size.mjs`, or modify any historical Layer 2 golden PNGs (`01`–`32`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-14-wave-30-stage-0a.md`:

```bash
npm run verify
node scripts/check-bundle-size.mjs
npx vitest run packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/app/tests/w24-workholding-and-probing.test.ts packages/app/tests/w26-leather-production-studio.test.ts packages/app/tests/w29-leather-forming-seam-studio.test.ts
# Independent C libbrotlienc.so.1 verification (0 B diff) & node --check on all 3 dist/assets/*.js
# Programmatic JSON & bundle audit proving:
#   (a) shop-catalogs-v1.json <= 1,260,000 B raw, chunkCopyBlocksMain + chunkCopyBlocksWorker present, 0 rogue 'chunkCopyBlocks', 0 unused b, 0 dead .o/.s, 0 OOB
#   (b) 0 _B[ / _b[ / _K[ / _P[ / _i( lookups across >= 21 audited AST decls for all 21 HOT_RAYCAST_METHODS in dist/assets/index-*.js
# Paired live browser perf verification confirming P-01 <= 380 ms Target (<= 410 ms Watch) AND paired P-11:
#   SJCAD_HEADED_MONITOR=auto (<= 0.60 ms Target / <= 0.85 ms Hard) AND SJCAD_HEADED_MONITOR=smallest (<= 1.00 ms Watch / <= 1.25 ms env)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # must be empty
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H26-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18`, `W30-R1a` & Two-Pass Catalog Pass:** App JS Brotli `q=11` is **`<= 482,500 B` Hard Cap** (Target `<= 480,000–482,000 B`, `>= 17,500 B` reserve) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`, `node --check` clean), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,800 B`, `W15_STATIC_TABLE_SPECS === 92` with `L5280-5283` `dialects.ts` chaining refactor and zero duplication of `externalizeUiDraftPresets()` (`m34c-drafts.ts`), `extraEmptyArrays` (`CAM_*_OPTIONS`, `UI_SCALE_QUICK_PRESETS`), tree-shaken tables, or all `10` banned tables, `w12-stage0-catalog-hydration.test.ts:1816,2007` harmonized to `1_320_000`, and `shop-catalogs-v1.json <= 1,260,000 B` raw with `0` rogue/unused/dead/OOB.
2. **`P-01`, Paired `P-11`, Soundness & Zero-Drift Pass:** `HOT_RAYCAST_METHODS.size === 21` (`L1604-1626`) with `0` `_B[`/`_b[`/`_K[`/`_P[`/`_i(` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5` (`L1718`), `if (role !== 'main')` (`L2095`) intact, ALL `W25-R4`–`W29-R4` AST soundness tests pass, live `P-01 <= 380 ms`, paired `P-11` passes (`auto <= 0.60 ms` [`<= 0.85 ms` hard] & `smallest <= 1.00 ms` Watch [`<= 1.25 ms` env]), `npm run verify` passes (`0` warnings), and Layer 2 `01`–`32` passes `139/139` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H26-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
