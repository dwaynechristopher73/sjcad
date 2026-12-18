# Wave 34 Stage 0A — `W34-STAGE0A-P18-RECLAMATION` (`chore/wave-34-seam-prep`) — Mandatory `P-18` Reclamation (`<= 484,000 B` Hard Cap / `<= 482,000–483,500 B` Target, Expanded `W34-R1a` `99 -> 103` Harvesting `#100 CHRONOGRAPH_FRICTION_CATALOG`, `#101 CALENDAR_SPRING_ALLOY_CATALOG`, `#102 COMPLICATIONS_WORKBENCH_PRESETS` [w/ Vite Spike Fallback `99 -> 102`], & `#103 COMPLICATIONS_PRESET_UI_DEFAULTS` [`5,003 B` Raw], `W34-R2` `cad.worker.ts` & `W34-R3` UI Consolidation Preserving `>= 86.24%` Tier-A Branches, `W34-R4` Unshipped Canonical Cap `1,550 -> 1,650 KB` Holding Shipped Option 2 `main <= 650 KB`, `worker <= 1,150 KB` & `P-01 <= 360 ms` Stretch, `0` Edits to `main.ts`/`pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`/`cad-client.ts`/`viewport/**`/`styles.css`), Paired Dual-Backend `P-11` Telemetry, `+0 B` Frozen WASM & `155/155` Layer 2 `01`–`36` `0.0000%` Drift

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 34 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 046](../../../decisions/046-wave-34-v1-23-architecture.md) §1 · [A30](../../../analysis/A30-wave-34-p18-headroom-and-v1-23-metrology.md) §1–§2 & Brief `H30-T1` · [WAVE-34-MANIFEST.md](./WAVE-34-MANIFEST.md).
- **Why Stage 0A, Expanded `W34-R1a` (`99 -> 103`) & Canonical Cap Harmonization (`1,550 -> 1,650 KB`) Are Mandatory (`A30` §1.2–§1.5):**
  1. **Exceeded `485,000 B` Stage 0A Trigger:** At `v1.22.0` (`8c67082` / `fccf18b`), App JS Brotli `q=11` is **`488,696 B / 500,000 B`** (`cad.worker 338,977 B`, `index 126,846 B`, `occt-wasm 22,873 B`) — `+3,696 B` above `485,000 B`, `+196 B` above `488,500 B` Stretch, and only `1,304 B` below `490,000 B` Target (`11,304 B` reserve). Wave 34 Option C (`@sjcad/cam` holemaking pure-TS modules + `handleGenerateHolemakingCam` + `CamPanel`) projects `+3,500 to +5,500 B` gross Br11; skipping Stage 0A lands at `~492,196–494,196 B` (guaranteed breach of `490,000 B` Target!). Reclaiming `-5,200 to -7,200 B` upfront lands `<= 482,000–483,500 B` (`<= 484,000 B` Hard Cap, `>= 16,000 B` reserve) while keeping `occt-wasm@5.18.6-sjcad.3` frozen at `4,633,543 B` (`NO STAGE 0B REQUIRED`).
  2. **Expanded `W34-R1a` (`99 -> 103`, `5,003 B` Raw) & Proactive Unshipped Canonical Cap Harmonization:** Direct source inspection on `8c67082` proved **4** live, zero-module-init-deref Wave 33 tables (`0` domain/UI `.ts` edits): `#100 CHRONOGRAPH_FRICTION_CATALOG` (`990 B`), `#101 CALENDAR_SPRING_ALLOY_CATALOG` (`1,032 B`), `#102 COMPLICATIONS_WORKBENCH_PRESETS` (`2,108 B` — live via `calendar-jumper-quickset.ts:483, 486`!), and `#103 COMPLICATIONS_PRESET_UI_DEFAULTS` (`873 B`, auto-routed to `main` via `L6535`). Meanwhile, shipped Option 2 Role-Pruned runtime bundles hold huge headroom (`main = 482,433 B <= 650 KB`, `worker = 1,048,545 B <= 1,150 KB`), whereas unshipped canonical source `shop-catalogs-v1.json` sits at `1,469,111 B <= 1,550 KB` (`80,889 B` left) — proactively raising unshipped canonical `1,550,000 -> 1,650,000 B` at `w12:1886, 2077` while HOLDING shipped `650 / 1,150 KB` eliminates mid-Track-C churn with `0 ms` `P-01` impact.
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `0` domain `.ts` edits, **`0` edits to `main.ts`, `pwa-sw-plugin.ts`, `pwa-sw.test.ts`, `scripts/check-bundle-size.mjs`, `cad-client.ts`, `viewport/**`, or `styles.css`**, `@sjcad/app` Tier-A branch coverage **`>= 86.24%` (`>= 86.0%` floor)** strictly preserved, `P-01 <= 360 ms` Stretch / `<= 380 ms` Target, paired `P-11` (`auto <= 0.60 ms` Target / `<= 0.85 ms` Hard AND `smallest <= 1.00 ms` Watch / `<= 1.25 ms` XWayland Envelope + `0` `_B[` across all `21` `HOT_RAYCAST_METHODS`), and `0.0000%` drift across ALL `36/36` historical Layer 2 golden dirs (`01`–`36`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w34-stage0a` on `chore/wave-34-seam-prep` off post-plan `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 21 files):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,horology-panel,cam-panel,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/2026-12-18-wave-34-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/src/main.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/tests/pwa-sw.test.ts`, `packages/app/e2e/pwa-offline.spec.ts`, ALL historical Wave unit tests (`w16`–`w33`), `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `scripts/check-bundle-size.mjs`, `scripts/run-lint.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Based on the context above, reclaim `-5,200 to -7,200 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 482,000–483,500 B` Target** (**`<= 484,000 B` Hard Cap**, `>= 16,000 B` reserve vs `500,000 B`), expand `W15_STATIC_TABLE_SPECS` **`99 -> 103`** (`W34-R1a`, fallback `99 -> 102` if `#102` is tree-shaken by Rollup), harmonize unshipped canonical source cap `1,550,000 -> 1,650,000 B` while **HOLDING** shipped Option 2 `dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B` and `dist/knowledge/shop-catalogs-worker-v1.json <= 1,150,000 B` (`0` empty-string derefs), preserve `@sjcad/app` Tier-A branch coverage `>= 86.24%`, keep `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`) and `dist/sw.js <= 2,850 B`, verify live **`P-01 <= 360 ms` Stretch (`<= 380 ms` Target)** and paired **`P-11`** (`auto <= 0.60 ms` & `smallest <= 1.00 ms` Watch / `<= 1.25 ms` env, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`), keep ALL `W25-R4`–`W33-R4` AST soundness tests green, and pass `155/155` Layer 2 (`01`–`36`) with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W34-R1a`, `W34-R2..W34-R4`, `A30` §1.3–§1.5) until every target and hard cap is cleared:

1. **`W34-R1a` — Expanded `99 -> 103` `W15_STATIC_TABLE_SPECS` (`-700 to -1,200 B`, `5,003 B` Raw, `0` Domain/UI `.ts` Edits):**
   - Append Wave 33's `4` verified live zero-init-deref tables right at `packages/app/knowledge-pack-vite-plugin.ts:1430-1431` (before closing `];` at `L1431`):
     1. `#100` `CHRONOGRAPH_FRICTION_CATALOG` (`packages/horology/src/complications/chronograph-mechanics.ts:50-57`, `kind: 'object'`, `sectionKey: 'chronographFrictionCatalog'`, `990 B` raw / `770 B` worker JSON).
     2. `#101` `CALENDAR_SPRING_ALLOY_CATALOG` (`packages/horology/src/complications/calendar-jumper-quickset.ts:26-33`, `kind: 'object'`, `sectionKey: 'calendarSpringAlloyCatalog'`, `1,032 B` raw / `819 B` worker JSON).
     3. `#102` `COMPLICATIONS_WORKBENCH_PRESETS` (`packages/horology/src/complications/calendar-jumper-quickset.ts:123-129`, `kind: 'object'`, `sectionKey: 'complicationsWorkbenchPresets'`, `2,108 B` raw / `1,492 B` worker JSON). *Verify live presence in built `cad.worker-*.js` during Vite build spike; if Rollup unexpectedly tree-shakes it, drop `#102` and lock `99 -> 102` (`#100, #101, #103`)!*
     4. `#103` `COMPLICATIONS_PRESET_UI_DEFAULTS` (`packages/app/src/ui/horology-panel.ts:298-309`, `kind: 'object'`, `sectionKey: 'complicationsPresetUiDefaults'`, `873 B` raw / `574 B` main JSON, auto-routed to `main` via `splitShopCatalogsByRole` `L6535`).
   - Decline 1-line scalar math constants (`DEG_TO_RAD`, `RAD_TO_DEG`); never touch permanently banned tables (`w12`), `externalizeUiDraftPresets()`, or `extraEmptyArrays`.
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1283` (`expect(W15_STATIC_TABLE_SPECS).toHaveLength(103)` [or `102` on fallback]) and add 1:1 Node-parity assertions for every newly harvested section.
2. **`W34-R2` — `cad.worker.ts` Cold Handler Compaction (`-2,600 to -3,800 B` — Primary Worker Lever):**
   - Compact repeated cold handler boilerplate inside `packages/app/src/worker/cad.worker.ts` (`362,041 B` / `9,676 L`, `165` top-level fns) — led by direct CAM/machinery prep targets (`handleGenerateMillTurnToolpath` `L7252-7419`, `handleGenerateTurningToolpath` `L7011-7132`, `handlePostProcessCamProgram` `L7968-8085`, `evaluateMechanismsBench` `L4238-4430`, `evaluateSpringsBench` `L4432-4631`, `handleVerifyMachineArtifact` `L9172-9353`) plus secondary cold targets (`handleBuildHorologyPart` `L5219-5523`, `handleRunSurfaceAnalysis` `L2538-2776`, `handleBuildLeatherPattern` `L1837-2052`, `handleBuildHg2Pair` `L5914-6111`, `handleExportTier13D` `L4963-5121`, `handleExportHlrOrSetupPackage` `L4780-4943`, `handleEvaluateLeatherDfm` `L8664-8871`, `buildLeatherClosureForWorker` `L1723-1835`), factoring repeated workbench error/payload/SVG/Markdown/JSON response wrappers into shared cold worker helpers (`52 -> 52` unchanged RPCs, `0` protocol edits, `0` domain edits, `K-08` determinism preserved).
3. **`W34-R3` — Cold UI Panel Consolidation (`-1,600 to -2,400 B` — Primary Main-Thread Lever):**
   - Consolidate repeated bench validator/formatter/DOM-row patterns across cold UI panels (`studio-drawer.ts`, `machinery-panel.ts`, `m3-construct-drafts.ts`, `property-manager-construct.ts`, `horology-panel.ts`, `cam-panel.ts`, `assembly-panel.ts`) onto `packages/app/src/ui/panel-helpers.ts` **WITHOUT adding untested branches to Tier-A `panel-helpers.ts` or `state.ts`** (verify `npm run test:coverage` keeps `@sjcad/app` Tier-A branch coverage **`>= 86.24%`**!), strictly preserving `0` `main.ts`/viewport/rAF/`styles.css` edits, `cam-panel.ts:601` `isWh`, `horology-panel.ts` `isChrono`/`isCaseRotor`/`isComplications`, and `0.0000%` drift on `01`–`36`.
4. **`W34-R4` — Canonical Cap Harmonization + Mandatory Two-Pass AST Refresh & Paired `P-11` Telemetry (`-300 to -600 B`):**
   - In `packages/app/tests/w12-stage0-catalog-hydration.test.ts`: harmonize unshipped canonical source cap at **`L1886, L2077`** (`1_550_000 -> 1_650_000`) while **STRICTLY HOLDING shipped Option 2 runtime caps `main <= 650,000 B` & `worker <= 1,150,000 B` at `L2590-2591, L2607-2608`**!
   - Strictly preserve `HOT_RAYCAST_METHODS` (`21` methods at `knowledge-pack-vite-plugin.ts:1687-1709`), `PROP_ACCESS_MIN_LEN = 5` (`L1801`), `if (role !== 'main')` (`L2207`), `pickFreshLocal` (`L5915`), Option 2 `0` empty-string derefs (`L6523-6600+`), and ALL `W25-R4`–`W33-R4` AST soundness tests.
   - Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` (including `r`) into `shop-catalogs-v1.json`, and run Pass 2 production build (`0` rogue `chunkCopyBlocks`, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, source `<= 1,650,000 B`, `dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B`, `dist/knowledge/shop-catalogs-worker-v1.json <= 1,150,000 B`, redundant `dist/knowledge/shop-catalogs-v1.json` absent).
   - Log paired live `P-11` measurements under BOTH `SJCAD_HEADED_MONITOR=auto` (`<= 0.60 ms` Target / `<= 0.85 ms` Hard) AND `SJCAD_HEADED_MONITOR=smallest` (`<= 1.00 ms` Watch / `<= 1.25 ms` env), plus `P-01 <= 360 ms` Stretch (`<= 380 ms` Target).

## Non-Goals

- Do not add Wave 34 CAM Holemaking features, `Q-01` floor/shard edits, `Q-04` `run-lint.mjs` edits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not edit `packages/app/src/main.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/tests/pwa-sw.test.ts`, `scripts/check-bundle-size.mjs`, any historical Wave unit tests (`w16`–`w33`), or any historical Layer 2 golden PNGs (`01`–`36`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-18-wave-34-stage-0a.md`:

```bash
npm run verify
node scripts/check-bundle-size.mjs
npm run test:coverage  # confirm @sjcad/app Tier-A branch coverage >= 86.24% (>= 86.0% floor)
npx vitest run packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/app/tests/pwa-sw.test.ts packages/app/tests/w24-workholding-and-probing.test.ts packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts packages/app/tests/w33-horology-complications-bench.test.ts
# Independent C libbrotlienc.so.1 verification (0 B diff) & node --check on all 3 dist/assets/*.js
# Programmatic Option 2 AST + JSON audit proving:
#   (a) public/knowledge/shop-catalogs-v1.json <= 1,650,000 B, dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B, dist/knowledge/shop-catalogs-worker-v1.json <= 1,150,000 B, dist/knowledge/shop-catalogs-v1.json absent, 0 rogue/unused/dead/OOB/unclassified
#   (b) exact copyTable/shortCopyTable/tinyCopyTable array-length invariance AND 0 empty-string derefs across EVERY chunkCopyBlocks.{b,k,s,p,r} and live built __sjT/__sjS call in dist/assets/{index,cad.worker}-*.js
#   (c) 0 _B[ / _b[ / _K[ / _P[ / _i( lookups across >= 21 audited AST decls for all 21 HOT_RAYCAST_METHODS in dist/assets/index-*.js
#   (d) git diff origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/ packages/app/src/styles.css is empty!
# Paired live browser perf verification confirming P-01 <= 360 ms Stretch (<= 380 ms Target) AND paired P-11:
#   SJCAD_HEADED_MONITOR=auto (<= 0.60 ms Target / <= 0.85 ms Hard) AND SJCAD_HEADED_MONITOR=smallest (<= 1.00 ms Watch / <= 1.25 ms env)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # must be empty
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H30-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18`, `W34-R1a` & Option 2 Role-Split Caps Pass:** App JS Brotli `q=11` is **`<= 484,000 B` Hard Cap** (Target `<= 482,000–483,500 B`, `>= 16,000 B` reserve) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`, `node --check` clean), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,850 B`, `W15_STATIC_TABLE_SPECS === 103` (or `102` on verified `#102` tree-shake fallback; `0` domain/UI `.ts` edits), Option 2 runtime caps HELD (`shop-catalogs-main-v1.json <= 650,000 B`, `shop-catalogs-worker-v1.json <= 1,150,000 B`, `0` empty-string derefs, exact length invariance) with canonical harmonized `<= 1,650,000 B` (`0` rogue/unused/dead/OOB), and `0` edits to `main.ts`/`pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`/`cad-client.ts`/`viewport/**`/`styles.css`.
2. **`P-01`, Paired `P-11`, Tier-A Coverage, Soundness & Zero-Drift Pass:** `HOT_RAYCAST_METHODS.size === 21` (`L1687-1709`) with `0` `_B[`/`_b[`/`_K[`/`_P[`/`_i(` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5` (`L1801`), `if (role !== 'main')` (`L2207`), `pickFreshLocal` (`L5915`) intact, ALL `W25-R4`–`W33-R4` AST soundness tests pass, `@sjcad/app` Tier-A branch coverage is `>= 86.24%`, live `P-01 <= 360 ms` Stretch (`<= 380 ms` Target), paired `P-11` passes (`auto <= 0.60 ms` [`<= 0.85 ms` hard] & `smallest <= 1.00 ms` Watch [`<= 1.25 ms` env]), `npm run verify` passes (`0` warnings), and Layer 2 `01`–`36` passes `155/155` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H30-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
