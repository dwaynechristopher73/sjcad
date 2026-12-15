# Wave 31 Stage 0A — `W31-STAGE0A-P18-RECLAMATION` (`chore/wave-31-seam-prep`) — Mandatory `P-18` Reclamation (`<= 484,000 B` Hard Cap / `<= 482,000–483,500 B` Target, `W31-R1a` `92 -> 96` Four Live Wave 30 CAM Tables + **Option 1 Two-Tier `shop-catalogs` Role-Split** [`main <= 650 KB` / `worker <= 1,050 KB`, `-45 to -70 ms` `P-01`, Sole 1-Line `main.ts:183`, `0` Edits to `pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`/`w16`–`w30`], `W31-R2..W31-R4` incl. `w12:1843,2034 -> 1_400_000`), Paired Dual-Backend `P-11` Telemetry, `+0 B` Frozen WASM & `143/143` Layer 2 `01`–`33` `0.0000%` Drift

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 31 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 043](../../../decisions/043-wave-31-v1-20-architecture.md) §1 · [A27](../../../analysis/A27-wave-31-p18-headroom-and-v1-20-metrology.md) §1–§2 & Brief `H27-T1` · [WAVE-31-MANIFEST.md](./WAVE-31-MANIFEST.md).
- **Why Stage 0A & Option 1 Role-Split Are Mandatory (`A27` §1.2–§1.4):**
  1. **Insufficient `P-18` Reserve Below Target:** At `v1.19.0` (`c05c5f4` / `f6eb016`), App JS Brotli `q=11` is **`488,830 B / 500,000 B`** (`cad.worker 337,461 B`, `index 128,496 B`, `occt-wasm 22,873 B`) — only `1,170 B` below `490,000 B` Target (`11,170 B` reserve). Wave 31 Option B (`@sjcad/assembly` springs + Belleville + `evaluateSpringsBench` + `MachineryPanel`) projects `+3,200 to +5,000 B` gross Br11; skipping Stage 0A guarantees a `490,000 B` Target breach. Reclaiming `-4,400 to -7,500 B` upfront lands `<= 482,000–483,500 B` (`<= 484,000 B` Hard Cap, `>= 16,000 B` reserve) while keeping `occt-wasm@5.18.6-sjcad.3` frozen at `4,633,543 B` (`NO STAGE 0B REQUIRED`).
  2. **Urgent `P-01` Cold-Boot Margin Exhausted (`379.74 ms` vs `380 ms` Target!):** Monolithic `shop-catalogs-v1.json` (`1,255,296 B`, `116` keys) pushed `P-01` to `379.74 ms` (`p95 383.91 ms`, only `0.26 ms` margin). Activating **Option 1 Two-Tier `shop-catalogs` Role-Split** in Stage 0A keeps committed `packages/app/public/knowledge/shop-catalogs-v1.json` as canonical single source-of-truth (protecting ALL `14` historical Wave tests `w16`–`w30` with `0` edits!) while emitting role-split runtime artifacts **`shop-catalogs-main-v1.json`** (`579,707 B` live, `30` keys, `-53.8%`) and **`shop-catalogs-worker-v1.json`** (`948,440 B` live, `90` keys, `-24.4%`) — cutting boot JSON parsed by `-982,445 B` (`-39.1%`), recovering **`-45 to -70 ms` on `P-01`** (`~310–335 ms`), and requiring **`0` edits to `pwa-sw-plugin.ts`, `pwa-sw.test.ts`, or immutable `scripts/check-bundle-size.mjs`**!
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `0` domain `.ts` edits, sole 1-line `main.ts:183` fetch URL switch confined strictly to Stage 0A, `0` edits to `cad-client.ts`/`viewport/**`/`styles.css`/`pwa-sw-plugin.ts`/`check-bundle-size.mjs`, `P-01 <= 360 ms` Stretch / `<= 380 ms` Target (`<= 410 ms` Watch), paired `P-11` (`auto <= 0.60 ms` Target / `<= 0.85 ms` Hard AND `smallest <= 1.00 ms` Watch / `<= 1.25 ms` XWayland Envelope + `0` `_B[` across all `21` `HOT_RAYCAST_METHODS`), and `0.0000%` drift across ALL `33/33` historical Layer 2 golden dirs (`01`–`33`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w31-stage0a` on `chore/wave-31-seam-prep` off post-plan `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 23 files):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/src/main.ts` *(STRICTLY `1` line at `L183`: `'/knowledge/shop-catalogs-v1.json'` -> `'/knowledge/shop-catalogs-main-v1.json'` — zero other edits to `main.ts`!)*
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/e2e/pwa-offline.spec.ts`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,horology-panel,cam-panel,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/2026-12-15-wave-31-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/pwa-sw-plugin.ts`, `packages/app/tests/pwa-sw.test.ts`, ALL `14` historical Wave unit tests (`w16`–`w30`), `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `scripts/check-bundle-size.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Based on the context above, reclaim `-4,400 to -7,500 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 482,000–483,500 B` Target** (**`<= 484,000 B` Hard Cap**, `>= 16,000 B` reserve vs `500,000 B`), expand `W15_STATIC_TABLE_SPECS` **`92 -> 96`** (`W31-R1a`, harvesting all `4` verified live Wave 30 CAM tables), activate **Option 1 Two-Tier `shop-catalogs` Role-Split** (`shop-catalogs-main-v1.json <= 650,000 B`, `shop-catalogs-worker-v1.json <= 1,050,000 B`, canonical source `<= 1,350,000 B`, `w12:1843,2034 -> 1_400_000`, `0` edits to `pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`/`w16`–`w30`), keep `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`) and `dist/sw.js <= 2,850 B`, verify live **`P-01 <= 360 ms` Stretch (`<= 380 ms` Target)** and paired **`P-11`** (`auto <= 0.60 ms` & `smallest <= 1.00 ms` Watch / `<= 1.25 ms` env, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`), keep ALL `W25-R4`–`W30-R4` AST soundness tests green, and pass `143/143` Layer 2 (`01`–`33`) with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W31-R1a`, `W31-R2..W31-R4` + Option 1 Role-Split, `A27` §1.2 & §1.4) until every target and hard cap is cleared:

1. **`W31-R1a` — ALL `4` Verified Live Wave 30 CAM Zero-Init-Deref Tables (`-650 to -1,100 B`, `92 -> 96` `W15_STATIC_TABLE_SPECS`, `0` Domain `.ts` Edits):**
   - Append strictly these `4` verified live Wave 30 CAM specs (`3,278 B` raw) right after `packages/app/knowledge-pack-vite-plugin.ts:1385` (before closing `];` at `L1386`):
     1. `HIGHSPEED_MACHINE_DYNAMICS_PRESETS` (`packages/cam/src/highspeed/trochoidal-slot-rctf.ts:51-78`, `kind: 'object'`, `sectionKey: 'highspeedMachineDynamicsPresets'`, `1,754 B`)
     2. `HIGHSPEED_MATERIAL_KIENZLE_PRESETS` (`packages/cam/src/highspeed/trochoidal-slot-rctf.ts:81-96`, `kind: 'object'`, `sectionKey: 'highspeedMaterialKienzlePresets'`, `893 B`)
     3. `ENDMILL_SUBSTRATE_PROPERTIES` (`packages/cam/src/highspeed/deflection-and-chatter-sld.ts:36-41`, `kind: 'object'`, `sectionKey: 'endmillSubstrateProperties'`, `366 B`)
     4. `HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER` (`packages/cam/src/highspeed/deflection-and-chatter-sld.ts:33-34`, `kind: 'string'`, `sectionKey: 'highspeedFrfDisclaimer'`, `265 B`)
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1249` (`expect(W15_STATIC_TABLE_SPECS).toHaveLength(96)`) and add 1:1 Node-parity assertions for all `4` sections. Never touch the `10` permanently banned tables (`w12`), `externalizeUiDraftPresets()`, `extraEmptyArrays`, or tree-shaken tables.
2. **Option 1 Two-Tier `shop-catalogs` Role-Split (`A27` §1.2, Confined Strictly to Stage 0A):**
   - Keep `packages/app/public/knowledge/shop-catalogs-v1.json` as the canonical single source-of-truth in git (`0` edits to `14` historical Wave unit tests `w16`–`w30`!).
   - In `packages/app/knowledge-pack-vite-plugin.ts`:
     - Export pure deterministic `splitShopCatalogsByRole(catalog)` classifying EVERY key into `main` vs `worker` vs `shared` (`schemaVersion`, `copyTable`, `shortCopyTable`, `tinyCopyTable`), asserting `0` unclassified keys and `mainKeys ∪ workerKeys === allKeys` (`main`: `30` keys = `4` shared + `5` UI/GLSL [`chunkCopyBlocksMain`, `uiSelectOptions`, `shaderChunks`, `uiIcons`, `uiDraftPresets`] + `21` UI/main `W15` tables; `worker`: `90 -> 94` keys = `4` shared + `chunkCopyBlocksWorker`, `workerPresets`, `camDialects`, `12` `SHOP_CATALOG_LEAF_STUBS` + `71 -> 75` domain `W15` tables).
     - In `configureServer`: serve `/knowledge/shop-catalogs-main-v1.json` and `/knowledge/shop-catalogs-worker-v1.json` on-the-fly from `shop-catalogs-v1.json`.
     - In `writeBundle` (main build only — runs BEFORE `sjcadPwaSwPlugin.closeBundle()` per `packages/app/vite.config.ts:14-17`!): emit `dist/knowledge/shop-catalogs-main-v1.json` and `dist/knowledge/shop-catalogs-worker-v1.json`, and remove redundant `dist/knowledge/shop-catalogs-v1.json` so `sjcadPwaSwPlugin` automatically precaches ONLY the two live role packs (`0` edits to `pwa-sw-plugin.ts`, `pwa-sw.test.ts`, or `scripts/check-bundle-size.mjs`!).
   - Update **`packages/app/src/main.ts:183`** (STRICTLY `1` line!): `fetch('/knowledge/shop-catalogs-v1.json')` -> `fetch('/knowledge/shop-catalogs-main-v1.json')`.
   - Update **`packages/app/src/worker/cad.worker.ts:8720,8722`**: `fetch('/knowledge/shop-catalogs-v1.json')` -> `fetch('/knowledge/shop-catalogs-worker-v1.json')`.
   - Update **`packages/app/e2e/pwa-offline.spec.ts:114,128-145`**: verify SW precache & offline CacheStorage + COOP/COEP headers on **BOTH** `/knowledge/shop-catalogs-main-v1.json` (`uiSelectOptions` non-empty) AND `/knowledge/shop-catalogs-worker-v1.json` (`camTools`, `sketchGlyphs`).
   - In **`packages/app/tests/w12-stage0-catalog-hydration.test.ts`**: harmonize canonical source cap at `L1840, L1843, L2030, L2034` (`1_320_000 -> 1_400_000`) and add `splitShopCatalogsByRole()` unit assertions enforcing `main <= 650,000 B`, `worker <= 1,050,000 B`, `mainKeys ∪ workerKeys === allCatalogKeys`, `0` unclassified keys, and `0` missing hydrator sections on either thread.
3. **`W31-R2` — `cad.worker.ts` Cold Handler Compaction (`-2,000 to -3,200 B` — Primary Worker Lever):**
   - Compact cold handlers inside `packages/app/src/worker/cad.worker.ts` (`349,004 B` / `9,397 L`), led by `evaluateMechanismsBench` (`L4109-4323`, `10,692 B` — factor shared 2D schematic `mkC`/`mkL`/`mkCir`/`mkPoly`/`mkBox` & report helpers reused directly by Wave 31 Option B!) + `handleGenerateHlrPreview` (`L4325-4422`, `4,054 B`), `handleExportHlrOrSetupPackage` (`L4433-4637`, `8,382 B`), `generateCamToolpathForContext` (`L6096-6401`), `handleVerifyMachineArtifact` (`L8888-9074`, `8,208 B`), `handleRunUnrollSquish` (`L1360-1483`, `4,885 B`) + `buildLeatherProductionForWorker` (`L1537`) / `buildLeatherFormingForWorker` (`L1624`), and `handleGenerateHighSpeedCam` (`L7332`) / `buildHighSpeedCamPostPayload` (`L7400`) (`52 -> 52` unchanged RPCs, `0` protocol edits, `0` domain edits, `K-08` determinism preserved).
4. **`W31-R3` — Cold UI Panel Consolidation (`-1,500 to -2,500 B` — Primary Main-Thread Lever):**
   - Consolidate repeated KPI-row, status-badge, unit-sync, and export wrappers across cold UI panels (`studio-drawer.ts`, `machinery-panel.ts`, `m3-construct-drafts.ts`, `property-manager-construct.ts`, `property-manager.ts`, `cam-panel.ts`, `horology-panel.ts`) onto `packages/app/src/ui/panel-helpers.ts` (`0` viewport/rAF/`styles.css` edits, strictly preserving `machinery-panel.ts:583` `mechanisms-bench`, `cam-panel.ts` `isWh`, `studio-drawer.ts` `isProd`/`isForm`, `horology-panel.ts` `isChrono`/`isCaseRotor`, and `0.0000%` drift on `01`–`33`).
5. **`W31-R4` — Mandatory Two-Pass Catalog Refresh (`e953436` Discipline) & Paired `P-11` Telemetry:**
   - Strictly preserve `HOT_RAYCAST_METHODS` (`21` methods at `knowledge-pack-vite-plugin.ts:1623-1645`), `PROP_ACCESS_MIN_LEN = 5` (`L1737`), `if (role !== 'main')` (`L2114`), and ALL `W25-R4`–`W30-R4` AST soundness tests.
   - Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` into `shop-catalogs-v1.json`, and run Pass 2 production build (`0` rogue `chunkCopyBlocks`, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, source `<= 1,350,000 B`, `dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B`, `dist/knowledge/shop-catalogs-worker-v1.json <= 1,050,000 B`, redundant `dist/knowledge/shop-catalogs-v1.json` absent).
   - Log paired live `P-11` measurements under BOTH `SJCAD_HEADED_MONITOR=auto` (`<= 0.60 ms` Target / `<= 0.85 ms` Hard) AND `SJCAD_HEADED_MONITOR=smallest` (`<= 1.00 ms` Watch / `<= 1.25 ms` env), plus `P-01 <= 360 ms` Stretch (`<= 380 ms` Target).

## Non-Goals

- Do not add Wave 31 Spring/Belleville features, `Q-01` floor/shard edits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not edit `packages/app/pwa-sw-plugin.ts`, `packages/app/tests/pwa-sw.test.ts`, `scripts/check-bundle-size.mjs`, any of the `14` historical Wave unit tests (`w16`–`w30`), or any historical Layer 2 golden PNGs (`01`–`33`).
- Do not modify any line of `packages/app/src/main.ts` other than the single fetch URL at `L183`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-15-wave-31-stage-0a.md`:

```bash
npm run verify
node scripts/check-bundle-size.mjs
npx vitest run packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/app/tests/pwa-sw.test.ts packages/app/tests/w27-machinery-mechanisms-bench.test.ts packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts
# Independent C libbrotlienc.so.1 verification (0 B diff) & node --check on all 3 dist/assets/*.js
# Programmatic JSON & role-split audit proving:
#   (a) public/knowledge/shop-catalogs-v1.json <= 1,350,000 B, dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B, dist/knowledge/shop-catalogs-worker-v1.json <= 1,050,000 B, dist/knowledge/shop-catalogs-v1.json absent, 0 rogue/unused/dead/OOB/unclassified
#   (b) 0 _B[ / _b[ / _K[ / _P[ / _i( lookups across >= 21 audited AST decls for all 21 HOT_RAYCAST_METHODS in dist/assets/index-*.js
#   (c) git diff origin/main..HEAD -- packages/app/src/main.ts touches strictly 1 line (L183)
# Paired live browser perf verification confirming P-01 <= 360 ms Stretch (<= 380 ms Target) AND paired P-11:
#   SJCAD_HEADED_MONITOR=auto (<= 0.60 ms Target / <= 0.85 ms Hard) AND SJCAD_HEADED_MONITOR=smallest (<= 1.00 ms Watch / <= 1.25 ms env)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # must be empty
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H27-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18`, `W31-R1a` & Option 1 Role-Split Pass:** App JS Brotli `q=11` is **`<= 484,000 B` Hard Cap** (Target `<= 482,000–483,500 B`, `>= 16,000 B` reserve) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`, `node --check` clean), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,850 B`, `W15_STATIC_TABLE_SPECS === 96` (exact `4` W30 CAM tables, `0` domain `.ts` edits), `dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B` & `shop-catalogs-worker-v1.json <= 1,050,000 B` (redundant `dist/knowledge/shop-catalogs-v1.json` absent; `pwa-offline.spec.ts` passes offline on BOTH packs; `0` edits to `pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`/`w16`–`w30`; `main.ts` diff strictly `1` line at `L183`), `w12:1843,2034` harmonized to `1_400_000`, and `0` rogue/unused/dead/OOB.
2. **`P-01`, Paired `P-11`, Soundness & Zero-Drift Pass:** `HOT_RAYCAST_METHODS.size === 21` (`L1623-1645`) with `0` `_B[`/`_b[`/`_K[`/`_P[`/`_i(` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5` (`L1737`), `if (role !== 'main')` (`L2114`) intact, ALL `W25-R4`–`W30-R4` AST soundness tests pass, live `P-01 <= 360 ms` Stretch (`<= 380 ms` Target), paired `P-11` passes (`auto <= 0.60 ms` [`<= 0.85 ms` hard] & `smallest <= 1.00 ms` Watch [`<= 1.25 ms` env]), `npm run verify` passes (`0` warnings), and Layer 2 `01`–`33` passes `143/143` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H27-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
