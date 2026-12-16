# Wave 33 Stage 0A — `W33-STAGE0A-P18-RECLAMATION` (`chore/wave-33-seam-prep`) — Mandatory `P-18` Reclamation (`<= 484,000 B` Hard Cap / `<= 482,000–483,500 B` Target, Exact `W33-R1a` `98 -> 99` Harvesting `ZIPPER_GAUGE_REFERENCE_CATALOG` [`1,408 B` Raw], `W33-R2` `cad.worker.ts` & `W33-R3` UI Consolidation, `W33-R4` Option 2 Role-Pruned `copyTable` [`r?: readonly number[]` + Index-Preserving `""` Slot-Blanking Cutting `main 620,716 -> 466,289 B` & `worker 1,083,176 -> 1,006,095 B`, Canonical Cap `1,450 -> 1,550 KB` Holding `main <= 650 KB`, `worker <= 1,150 KB` & `P-01 <= 360 ms` Stretch], `0` Edits to `main.ts`/`pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`/`cad-client.ts`/`viewport/**`/`styles.css`), Paired Dual-Backend `P-11` Telemetry, `+0 B` Frozen WASM & `151/151` Layer 2 `01`–`35` `0.0000%` Drift

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 33 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 045](../../../decisions/045-wave-33-v1-22-architecture.md) §1 · [A29](../../../analysis/A29-wave-33-p18-headroom-and-v1-22-metrology.md) §1–§2 & Brief `H29-T1` · [WAVE-33-MANIFEST.md](./WAVE-33-MANIFEST.md).
- **Why Stage 0A & Option 2 Role-Pruned `copyTable` Are Mandatory (`A29` §1.2–§1.5):**
  1. **Exceeded `485,000 B` Stage 0A Trigger:** At `v1.21.0` (`c7ab00c` / `92951e2`), App JS Brotli `q=11` is **`486,207 B / 500,000 B`** (`cad.worker 336,671 B`, `index 126,663 B`, `occt-wasm 22,873 B`) — `+1,207 B` above `485,000 B` and only `2,293 B` below `488,500 B` Stretch (`13,793 B` reserve). Wave 33 Option D (`@sjcad/horology` `HG-3` chronograph/calendar pure-TS modules + `evaluateHorologyComplicationsForWorker` + `HorologyPanel`) projects `+3,500 to +5,500 B` gross Br11; skipping Stage 0A breaches `488,500 B` Stretch and risks `490,000 B` Target. Reclaiming `-3,500 to -6,000 B` upfront lands `<= 482,000–483,500 B` (`<= 484,000 B` Hard Cap, `>= 16,000 B` reserve) while keeping `occt-wasm@5.18.6-sjcad.3` frozen at `4,633,543 B` (`NO STAGE 0B REQUIRED`).
  2. **Three-Way Catalog Saturation & `P-01` Relief:** All three catalog budgets sit near saturation (`worker = 1,083,176 B` vs `1,100 KB` trigger; `main = 620,716 B` vs `650 KB`; canonical `= 1,417,344 B` vs `1,450 KB`), and `P-01 = 353.100 ms` holds only `6.900 ms` below `360 ms` Stretch. Implementing **Option 2 Role-Pruned `copyTable`** (optional Pass-1 `r?: readonly number[]` direct-ref tracking + index-preserving `""` slot-blanking inside `splitShopCatalogsByRole`) cuts **`main 620,716 -> 466,289 B` (`-154,427 B`)** and **`worker 1,083,176 -> 1,006,095 B` (`-77,081 B`)** (`-231,508 B` combined boot JSON, reclaiming `~-12 to -18 ms` of `P-01`!) with **`0` edits to `main.ts`, `cad.worker.ts`, or `pwa-sw-plugin.ts`** and **`+0 B` App JS**!
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `0` domain `.ts` edits, **`0` edits to `main.ts`, `pwa-sw-plugin.ts`, `pwa-sw.test.ts`, `scripts/check-bundle-size.mjs`, `cad-client.ts`, `viewport/**`, or `styles.css`**, `P-01 <= 360 ms` Stretch / `<= 380 ms` Target, paired `P-11` (`auto <= 0.60 ms` Target / `<= 0.85 ms` Hard AND `smallest <= 1.00 ms` Watch / `<= 1.25 ms` XWayland Envelope + `0` `_B[` across all `21` `HOT_RAYCAST_METHODS`), and `0.0000%` drift across ALL `35/35` historical Layer 2 golden dirs (`01`–`35`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w33-stage0a` on `chore/wave-33-seam-prep` off post-plan `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 21 files):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,horology-panel,cam-panel,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/2026-12-16-wave-33-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/src/main.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/tests/pwa-sw.test.ts`, `packages/app/e2e/pwa-offline.spec.ts`, ALL historical Wave unit tests (`w16`–`w32`), `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `scripts/check-bundle-size.mjs`, `scripts/run-lint.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Based on the context above, reclaim `-3,500 to -6,000 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 482,000–483,500 B` Target** (**`<= 484,000 B` Hard Cap**, `>= 16,000 B` reserve vs `500,000 B`), expand `W15_STATIC_TABLE_SPECS` **`98 -> 99`** (`W33-R1a`, harvesting strictly `ZIPPER_GAUGE_REFERENCE_CATALOG`), implement **Option 2 Role-Pruned `copyTable`** cutting `dist/knowledge/shop-catalogs-main-v1.json <= 500,000 B` (`<= 650,000 B` HELD) and `dist/knowledge/shop-catalogs-worker-v1.json <= 1,030,000 B` (`<= 1,150,000 B` HELD) while harmonizing canonical cap `1,450,000 -> 1,550,000 B`, keep `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`) and `dist/sw.js <= 2,850 B`, verify live **`P-01 <= 360 ms` Stretch (`<= 380 ms` Target)** and paired **`P-11`** (`auto <= 0.60 ms` & `smallest <= 1.00 ms` Watch / `<= 1.25 ms` env, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`), keep ALL `W25-R4`–`W32-R4` AST soundness tests green, and pass `151/151` Layer 2 (`01`–`35`) with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W33-R1a`, `W33-R2..W33-R4`, `A29` §1.3–§1.5) until every target and hard cap is cleared:

1. **`W33-R1a` — Exact `98 -> 99` `W15_STATIC_TABLE_SPECS` (`-200 to -400 B`, `0` Domain `.ts` Edits):**
   - Append strictly Wave 32's verified live catalog right at `packages/app/knowledge-pack-vite-plugin.ts:1423-1424` (before closing `];` at `L1424`):
     - `ZIPPER_GAUGE_REFERENCE_CATALOG` (`packages/leather/src/closures/zipper-channel-and-corners.ts:52-73`, `kind: 'object'`, `sectionKey: 'zipperGaugeReferenceCatalog'`, `1,408 B` raw / `1,120 B` JSON, `0` module-init derefs).
   - **Explicit Exclusions:** Decline all `7` scalar primitives (`MIN_ZIPPER_TAPE_ENGAGEMENT_MM`, `WARN_ZIPPER_TAPE_ENGAGEMENT_MM`, `DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM`, `DEFAULT_HANDLE_CORD_FOOT_MM`, `DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA`, `DEFAULT_ANCHOR_KNOT_EFFICIENCY`, `DEFAULT_ANCHOR_LOAD_SHARE_FACTOR`) and private 3-item Sets (`<= 78 B` raw -> net negative vs hydrator stub). Never touch permanently banned tables (`w12`), `externalizeUiDraftPresets()`, or `extraEmptyArrays`.
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1278` (`expect(W15_STATIC_TABLE_SPECS).toHaveLength(99)`) and add 1:1 Node-parity assertion for `zipperGaugeReferenceCatalog`.
2. **`W33-R2` — `cad.worker.ts` Cold Handler Compaction (`-2,000 to -3,200 B` — Primary Worker Lever):**
   - Compact repeated cold handler boilerplate inside `packages/app/src/worker/cad.worker.ts` (`360,406 B` / `9,615 L`, `142` top-level fns) — led by direct horology prep targets **`handleBuildHorologyPart` (`L5150-5502`, `14,267 B`)**, **`handleBuildHg2Pair` (`L5814-6026`, `9,208 B`)**, **`handleEvaluateHorologyFits` (`L5668-5777`, `4,271 B`)**, and **`handleExportHg2Handoff` (`L6053-6140`, `3,338 B`)** (factoring shared horology workbench result/Markdown/SVG/JSON packaging directly reused by Track C's `HG-3` dispatch!), plus secondary cold targets (`handleRunSurfaceAnalysis` `L2542-2780`, `evaluateMechanismsBench` `L4242-4434` + `evaluateSpringsBench` `L4436-4635`, `handleBuildLeatherPattern` `L1841-2056`, `handleVerifyMachineArtifact` `L9106-9292`, `handleExportTier13D` `L4949-5115`, `handleGenerateMillTurnToolpath` `L7181-7348`) (`52 -> 52` unchanged RPCs, `0` protocol edits, `0` domain edits, `K-08` determinism preserved).
3. **`W33-R3` — Cold UI Panel Consolidation (`-1,400 to -2,400 B` — Primary Main-Thread Lever):**
   - Consolidate repeated KPI-row, status-badge, unit-sync, and export wrappers across cold UI panels (`studio-drawer.ts`, `machinery-panel.ts`, `m3-construct-drafts.ts`, `property-manager-construct.ts`, `property-manager.ts`, `cam-panel.ts`, **`horology-panel.ts`**) onto `packages/app/src/ui/panel-helpers.ts` (`0` `main.ts`/viewport/rAF/`styles.css` edits, strictly preserving `horology-panel.ts:541-542` `isChrono`/`isCaseRotor`, `studio-drawer.ts` `isProd`/`isForm`/`isClosure`, `machinery-panel.ts`, `cam-panel.ts`, and `0.0000%` drift on `01`–`35`).
4. **`W33-R4` — Option 2 Role-Pruned `copyTable` + Canonical Cap + Mandatory Two-Pass AST Refresh & Paired `P-11` Telemetry (`-250 to -500 B` JS & `-231,508 B` Boot JSON):**
   - **Option 2 Index-Preserving `""` Slot-Blanking + Direct-Ref Tracking (`r`):**
     1. Extend `ChunkCopyBlocksData` (`packages/app/knowledge-pack-vite-plugin.ts:1562`) with optional `readonly r?: readonly number[] | undefined` (sorted unique flat `__sjA` indices of EVERY direct `__sjT(N)` / `__sjS(N)` call — including ternary branches — observed in Pass 1 inside `collectUnifiedChunkCopyBlocks()` at `L4181` BEFORE `d.o` folding).
     2. In `splitShopCatalogsByRole()` (`packages/app/knowledge-pack-vite-plugin.ts:6073-6120`), compute `keepMain = refs(chunkCopyBlocksMain.{b,k,s,p,r})` and `keepWorker = refs(chunkCopyBlocksWorker.{b,k,s,p,r}) ∪ refs(chunkCopyBlocksOcct.{b,k,s,p,r})` (with conservative fallback `blk ∪ oInts ∪ unblocked` if `r` is absent in synthetic test fixtures) and map unreferenced slots in `split.main.{copyTable,shortCopyTable,tinyCopyTable}` and `split.worker.{copyTable,shortCopyTable,tinyCopyTable}` to `""`, keeping exact array lengths **100% INVARIANT** (**`0` edits to `main.ts`, `cad.worker.ts`, or `pwa-sw-plugin.ts`**!).
     3. In `packages/app/tests/w12-stage0-catalog-hydration.test.ts`: harmonize canonical source cap at `L1874, L2065` (`1_450_000 -> 1_550_000`), **strictly HOLD `main <= 650,000 B` & `worker <= 1,150,000 B` at `L2577-2578, L2594-2595`**, and add mandatory Option 2 soundness assertions (`L2500-2597`) proving exact array-length invariance AND `0` empty-string derefs across EVERY `chunkCopyBlocks.{b,k,s,p,r}` AND EVERY live `__sjT(i)`/`__sjS(i)` call in built `dist/assets/{index,cad.worker}-*.js`.
   - Strictly preserve `HOT_RAYCAST_METHODS` (`21` methods at `knowledge-pack-vite-plugin.ts:1661`), `PROP_ACCESS_MIN_LEN = 5` (`L1775`), `if (role !== 'main')` (`L2179`), and ALL `W25-R4`–`W32-R4` AST soundness tests.
   - Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` (including `r`) into `shop-catalogs-v1.json`, and run Pass 2 production build (`0` rogue `chunkCopyBlocks`, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, source `<= 1,550,000 B`, `dist/knowledge/shop-catalogs-main-v1.json <= 500,000 B` [Cap `<= 650,000 B`], `dist/knowledge/shop-catalogs-worker-v1.json <= 1,030,000 B` [Cap `<= 1,150,000 B`], redundant `dist/knowledge/shop-catalogs-v1.json` absent).
   - Log paired live `P-11` measurements under BOTH `SJCAD_HEADED_MONITOR=auto` (`<= 0.60 ms` Target / `<= 0.85 ms` Hard) AND `SJCAD_HEADED_MONITOR=smallest` (`<= 1.00 ms` Watch / `<= 1.25 ms` env), plus `P-01 <= 360 ms` Stretch (`<= 380 ms` Target).

## Non-Goals

- Do not add Wave 33 Horology Complications features, `Q-01` floor/shard edits, `Q-04` `run-lint.mjs` edits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not edit `packages/app/src/main.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/tests/pwa-sw.test.ts`, `scripts/check-bundle-size.mjs`, any historical Wave unit tests (`w16`–`w32`), or any historical Layer 2 golden PNGs (`01`–`35`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-16-wave-33-stage-0a.md`:

```bash
npm run verify
node scripts/check-bundle-size.mjs
npx vitest run packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/app/tests/pwa-sw.test.ts packages/app/tests/w25-horology-chronometry.test.ts packages/app/tests/w28-horology-case-rotor-bench.test.ts packages/app/tests/w32-leather-closures-handle-anchor.test.ts
# Independent C libbrotlienc.so.1 verification (0 B diff) & node --check on all 3 dist/assets/*.js
# Programmatic Option 2 AST + JSON audit proving:
#   (a) public/knowledge/shop-catalogs-v1.json <= 1,550,000 B, dist/knowledge/shop-catalogs-main-v1.json <= 500,000 B (Cap <= 650,000 B), dist/knowledge/shop-catalogs-worker-v1.json <= 1,030,000 B (Cap <= 1,150,000 B), dist/knowledge/shop-catalogs-v1.json absent, 0 rogue/unused/dead/OOB/unclassified
#   (b) exact copyTable/shortCopyTable/tinyCopyTable array-length invariance AND 0 empty-string derefs across EVERY chunkCopyBlocks.{b,k,s,p,r} and live built __sjT/__sjS call in dist/assets/{index,cad.worker}-*.js
#   (c) 0 _B[ / _b[ / _K[ / _P[ / _i( lookups across >= 21 audited AST decls for all 21 HOT_RAYCAST_METHODS in dist/assets/index-*.js
#   (d) git diff origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/ packages/app/src/styles.css is empty!
# Paired live browser perf verification confirming P-01 <= 360 ms Stretch (<= 380 ms Target) AND paired P-11:
#   SJCAD_HEADED_MONITOR=auto (<= 0.60 ms Target / <= 0.85 ms Hard) AND SJCAD_HEADED_MONITOR=smallest (<= 1.00 ms Watch / <= 1.25 ms env)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # must be empty
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H29-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18`, `W33-R1a` & Option 2 Role-Pruned `copyTable` Pass:** App JS Brotli `q=11` is **`<= 484,000 B` Hard Cap** (Target `<= 482,000–483,500 B`, `>= 16,000 B` reserve) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`, `node --check` clean), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,850 B`, `W15_STATIC_TABLE_SPECS === 99` (strictly `ZIPPER_GAUGE_REFERENCE_CATALOG`, `0` domain `.ts` edits), Option 2 reduces `shop-catalogs-main-v1.json <= 500,000 B` (Cap `<= 650,000 B` HELD) & `shop-catalogs-worker-v1.json <= 1,030,000 B` (Cap `<= 1,150,000 B` HELD) with canonical harmonized `<= 1,550,000 B` (`0` empty-string derefs, exact length invariance, `0` rogue/unused/dead/OOB), and `0` edits to `main.ts`/`pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`/`cad-client.ts`/`viewport/**`/`styles.css`.
2. **`P-01`, Paired `P-11`, Soundness & Zero-Drift Pass:** `HOT_RAYCAST_METHODS.size === 21` (`L1661`) with `0` `_B[`/`_b[`/`_K[`/`_P[`/`_i(` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5` (`L1775`), `if (role !== 'main')` (`L2179`) intact, ALL `W25-R4`–`W32-R4` AST soundness tests pass, live `P-01 <= 360 ms` Stretch (`<= 380 ms` Target), paired `P-11` passes (`auto <= 0.60 ms` [`<= 0.85 ms` hard] & `smallest <= 1.00 ms` Watch [`<= 1.25 ms` env]), `npm run verify` passes (`0` warnings), and Layer 2 `01`–`35` passes `151/151` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H29-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
