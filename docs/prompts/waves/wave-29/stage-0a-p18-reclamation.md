# Wave 29 Stage 0A — `W29-STAGE0A-P18-RECLAMATION` (`chore/wave-29-seam-prep`) — Mandatory Lean `P-18` Reclamation (`<= 482,500 B` Hard Cap / `<= 480,000–482,000 B` Target, `W29-R1a` `83 -> 89` Wave 28 Horology Tables Excluding Tree-Shaken Presets, `W29-R2..W29-R4` incl. `L1967 -> 1_260_000`), Paired Dual-Backend `P-11` Telemetry (`auto <= 0.60 ms` & `smallest <= 1.00 ms` Watch / `<= 1.25 ms` Env), `shop-catalogs-v1.json <= 1,200,000 B`, `P-01 <= 380 ms`, `+0 B` Frozen WASM & `135/135` Layer 2 `01`–`31` `0.0000%` Drift

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 29 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 041](../../../decisions/041-wave-29-v1-18-architecture.md) §1 · [A25](../../../analysis/A25-wave-29-p18-headroom-and-v1-18-metrology.md) §1–§2 & Brief `H25-T1` · [WAVE-29-MANIFEST.md](./WAVE-29-MANIFEST.md).
- **Why Stage 0A Is Mandatory (`A25` §1.2–§1.4):**
  1. **Insufficient `P-18` Reserve Below Stretch/Target:** At `v1.17.0` (`acf5342` / `053eab2`), App JS Brotli `q=11` is **`486,334 B / 500,000 B`** (`cad.worker` `333,393 B`, `index` `130,068 B`, `occt-wasm` wrapper `22,873 B`) — only `2,166 B` below `488,500 B` Stretch and `3,666 B` below `490,000 B` Target (`13,666 B` reserve vs `500,000 B`). Wave 29 Option A projects `+3,000 to +4,600 B` gross Br11; skipping Stage 0A pushes Track C to `~489.3–490.9 KB`, breaching Stretch and threatening Target ahead of Wave 30's heavier `@sjcad/cam` flagship. Reclaiming `-4,000 to -7,000 B` upfront lands `<= 480–482 KB` (`>= 17,500 B` reserve) while keeping `occt-wasm@5.18.6-sjcad.3` frozen at `4,633,543 B` (`NO STAGE 0B REQUIRED`).
  2. **Stale Wave 28 Catalog Ceiling (`w12-stage0-catalog-hydration.test.ts:1963,1967`):** Wave 28 Stage 0A left `expect(rawCatalogBytes).toBeLessThanOrEqual(1_180_000)` at `L1967` (vs `1_260_000` at `L1776`). With `shop-catalogs-v1.json` already at `1,152,019 B`, harmonizing `L1963,L1967` to `1_260_000` prevents a false test failure in Track C while `H25-T1` enforces `<= 1,200,000 B` for Stage 0A.
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/domain `.ts`, `shop-catalogs-v1.json <= 1,200,000 B`, `P-01 <= 380 ms` Target (`<= 410 ms` Watch), paired `P-11` (`auto <= 0.60 ms` Target / `<= 0.85 ms` Hard AND `smallest <= 1.00 ms` Watch / `<= 1.25 ms` XWayland Envelope + `0` `_B[` across all `21` `HOT_RAYCAST_METHODS`), `0.0000%` pixel drift across ALL `31/31` historical Layer 2 golden dirs (`01`–`31`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w29-stage0a` on `chore/wave-29-seam-prep` off post-plan `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 21 files):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,horology-panel,cam-panel,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/2026-12-14-wave-29-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/src/main.ts`, `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `scripts/check-bundle-size.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Based on the context above, reclaim `-4,000 to -7,000 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 480,000–482,000 B` Target** (**`<= 482,500 B` Hard Cap**, `>= 17,500 B` reserve vs `500,000 B`), expand `W15_STATIC_TABLE_SPECS` **`83 -> 89`** (`W29-R1a`, excluding tree-shaken Wave 28 presets and all `10` banned tables), harmonize `w12-stage0-catalog-hydration.test.ts:1963,1967` (`1_180_000 -> 1_260_000`), keep `shop-catalogs-v1.json <= 1,200,000 B` (`0` rogue/unused/dead/OOB), keep `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`) and `dist/sw.js <= 2,800 B`, verify live `P-01 <= 380 ms` and paired `P-11` (`auto <= 0.60 ms` & `smallest <= 1.00 ms` Watch / `<= 1.25 ms` env, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`), keep ALL `W25-R4`–`W28-R4` AST soundness tests green, and pass `135/135` Layer 2 (`01`–`31`) with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W29-R1a`, `W29-R2..W29-R4`, `A25` §1.4) until EVERY target and hard cap is cleared:

1. **`W29-R1a` — ALL `6` Live Bundled Wave 28 Zero-Init-Deref Static Tables/Constants (`-1,200 to -1,900 B`, `83 -> 89` `W15_STATIC_TABLE_SPECS`, `0` domain `.ts` edits):**
   - Externalize all `6` verified live zero-init-deref Wave 28 tables/constants (`4,665 B` raw incl. tree-shaken helpers) into `shop-catalogs-v1.json` via `W15_STATIC_TABLE_SPECS` (`packages/app/knowledge-pack-vite-plugin.ts:814-1330`):
     1. `ELASTOMER_COMPOUND_CATALOG` (`packages/horology/src/sealing/case-oring-gland.ts:125-131`, `'object'` / `elastomerCompoundCatalog`, `1,235 B` w/ helpers)
     2. `WATCH_CASE_ALLOY_CATALOG` (`case-oring-gland.ts:133-139`, `'object'` / `watchCaseAlloyCatalog`, `796 B` w/ `mkCaseAlloy`)
     3. `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER` (`case-oring-gland.ts:37-38`, `'string'` / `caseSealingDisclaimer`, `350 B`)
     4. `ROTOR_ALLOY_CATALOG` (`packages/horology/src/winding/automatic-rotor-and-magic-lever.ts:141-147`, `'object'` / `rotorAlloyCatalog`, `732 B` w/ helpers)
     5. `ROTOR_BEARING_CATALOG` (`automatic-rotor-and-magic-lever.ts:149-152`, `'object'` / `rotorBearingCatalog`, `587 B` w/ `mkBearing`)
     6. `CASE_ROTOR_PRESET_UI_DEFAULTS` (`packages/app/src/ui/horology-panel.ts:237-257`, `'object'` / `caseRotorPresetUiDefaults`, `965 B`)
   - **Explicitly exclude:** tree-shaken `CASE_ROTOR_WORKBENCH_PRESETS` (`automatic-rotor-and-magic-lever.ts:181-225` — already offloaded to `workerPresets.horologyCaseRotorPresets`!) and `DEFAULT_SWEEP_DEPTHS_M` (`case-oring-gland.ts:141`), PLUS all `10` permanently banned tables (`w12-stage0-catalog-hydration.test.ts:1199-1211`).
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1197` (`expect(W15_STATIC_TABLE_SPECS).toHaveLength(89)`) and add 1:1 Node-parity assertions for all `6` newly externalized tables/constants.
2. **`W29-R2` — `cad.worker.ts` Cold Handler Compaction (`-1,400 to -2,400 B`):**
   - Factor repeated cold handler boilerplate (`evaluateHorologyCaseRotorForWorker`, `handleBuildLeatherPattern` summary/error envelopes, shared finite-range/clamp/format helpers) inside `packages/app/src/worker/cad.worker.ts` (`336,795 B` / `9,077 L`, `68.55%` of App JS) into compact internal cold helpers (`52 -> 52` unchanged Worker RPCs, `0` protocol edits, `0` domain edits, `K-08` determinism preserved).
3. **`W29-R3` — Untouched Cold UI Panel Consolidation (`-1,200 to -2,200 B`):**
   - Consolidate untouched large cold UI panels (`studio-drawer.ts` `87.5 KB`, `machinery-panel.ts` `63.4 KB`, `m3-construct-drafts.ts` `61.4 KB`, `property-manager-construct.ts` `60.4 KB`, `property-manager.ts` `49.1 KB`, and sibling cold panels) via safe closure/helper compaction onto `packages/app/src/ui/panel-helpers.ts` (`0` edits to `main.ts`/`viewport/**`, strictly preserving `studio-drawer.ts:1888` `const isProd = kind === 'production-grading-lacing';`, `horology-panel.ts:540` `const isChrono = kind === 'chronometry-bench';`, and `0.0000%` drift on `01`–`31`).
4. **`W29-R4` — Mandatory Two-Pass Catalog Refresh (`e953436` Discipline), `L1967` Cap Harmonization & Paired `P-11` Telemetry (`-200 to -500 B`):**
   - Harmonize `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1963,1967` (`1_180_000 -> 1_260_000` matching `L1776`, Reconciliation `#4`).
   - Strictly preserve `HOT_RAYCAST_METHODS` (`21` methods at `knowledge-pack-vite-plugin.ts:1567-1589`), `PROP_ACCESS_MIN_LEN = 5` (`L1680`), `if (role !== 'main')` (`L2057`), and ALL `W25-R4`–`W28-R4` AST soundness tests (`w12-stage0-catalog-hydration.test.ts:1383-2010`).
   - Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` into `shop-catalogs-v1.json`, and run Pass 2 production build (`0` rogue `chunkCopyBlocks` key, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, `shop-catalogs-v1.json <= 1,200,000 B`).
   - Log paired live `P-11` measurements on the identical Stage 0A build under BOTH `SJCAD_HEADED_MONITOR=auto` (`<= 0.60 ms` Target / `<= 0.85 ms` Hard) AND default `SJCAD_HEADED_MONITOR=smallest` (`<= 1.00 ms` Watch / `<= 1.25 ms` XWayland Envelope), plus `P-01 <= 380 ms`.

## Non-Goals

- Do not add Wave 29 Leather features, `Q-01` floor edits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not externalize `CASE_ROTOR_WORKBENCH_PRESETS`, `DEFAULT_SWEEP_DEPTHS_M`, or any of the `10` permanently banned tables.
- Do not split beyond `3` `.js` assets, weaken `scripts/check-bundle-size.mjs`, or modify any historical Layer 2 golden PNGs (`01`–`31`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-14-wave-29-stage-0a.md`:

```bash
npm run verify
node scripts/check-bundle-size.mjs
npx vitest run packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/app/tests/w25-horology-chronometry.test.ts packages/app/tests/w26-leather-production-studio.test.ts
# Independent C libbrotlienc.so.1 verification (0 B diff) & node --check on all 3 dist/assets/*.js
# Programmatic JSON & bundle audit proving:
#   (a) shop-catalogs-v1.json <= 1,200,000 B raw, chunkCopyBlocksMain + chunkCopyBlocksWorker present, 0 rogue 'chunkCopyBlocks', 0 unused b, 0 dead .o/.s, 0 OOB
#   (b) 0 _B[ / _b[ / _K[ / _P[ / _i( lookups across >= 21 audited AST decls for all 21 HOT_RAYCAST_METHODS in dist/assets/index-*.js
# Paired live browser perf verification confirming P-01 <= 380 ms Target (<= 410 ms Watch) AND paired P-11:
#   SJCAD_HEADED_MONITOR=auto (<= 0.60 ms Target / <= 0.85 ms Hard) AND SJCAD_HEADED_MONITOR=smallest (<= 1.00 ms Watch / <= 1.25 ms env)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # must be empty
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H25-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18`, `W29-R1a` & Two-Pass Catalog Pass:** App JS Brotli `q=11` is **`<= 482,500 B` Hard Cap** (Target `<= 480,000–482,000 B`, `>= 17,500 B` reserve) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`, `node --check` clean), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,800 B`, `W15_STATIC_TABLE_SPECS === 89` (excluding tree-shaken `CASE_ROTOR_WORKBENCH_PRESETS`, `DEFAULT_SWEEP_DEPTHS_M`, and all `10` banned tables), `w12-stage0-catalog-hydration.test.ts:1967` harmonized to `1_260_000`, and `shop-catalogs-v1.json <= 1,200,000 B` raw with `0` rogue/unused/dead/OOB.
2. **`P-01`, Paired `P-11`, Soundness & Zero-Drift Pass:** `HOT_RAYCAST_METHODS.size === 21` with `0` `_B[`/`_b[`/`_K[`/`_P[`/`_i(` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5`, `if (role !== 'main')` intact, ALL `W25-R4`–`W28-R4` AST soundness tests pass, live `P-01 <= 380 ms`, paired `P-11` passes (`auto <= 0.60 ms` [`<= 0.85 ms` hard] & `smallest <= 1.00 ms` Watch [`<= 1.25 ms` env]), `npm run verify` passes (`0` warnings), and Layer 2 `01`–`31` passes `135/135` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H25-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
