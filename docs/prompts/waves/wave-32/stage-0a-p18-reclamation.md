# Wave 32 Stage 0A — `W32-STAGE0A-P18-RECLAMATION` (`chore/wave-32-seam-prep`) — Mandatory `P-18` Reclamation (`<= 484,000 B` Hard Cap / `<= 482,000–483,500 B` Target, Exact `W32-R1a` `96 -> 98` Two Live Wave 31 Spring Catalogs [`2,727 B` Raw], `W32-R2` `cad.worker.ts` & `W32-R3` UI Consolidation, `W32-R4` Proactive Role-Split Cap Harmonization [`worker 1,050 -> 1,150 KB` & Canonical `1,400 -> 1,450 KB`, Holding `main <= 650 KB` & `P-01 <= 360 ms` Stretch], `0` Edits to `main.ts`/`pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`/`cad-client.ts`/`viewport/**`/`styles.css`), Paired Dual-Backend `P-11` Telemetry, `+0 B` Frozen WASM & `147/147` Layer 2 `01`–`34` `0.0000%` Drift

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 32 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 044](../../../decisions/044-wave-32-v1-21-architecture.md) §1 · [A28](../../../analysis/A28-wave-32-p18-headroom-and-v1-21-metrology.md) §1–§2 & Brief `H28-T1` · [WAVE-32-MANIFEST.md](./WAVE-32-MANIFEST.md).
- **Why Stage 0A & Proactive Worker-Pack Cap Harmonization Are Mandatory (`A28` §1.2–§1.4):**
  1. **Insufficient `P-18` Reserve Below Target:** At `v1.20.0` (`881a735` / `4c0fd03`), App JS Brotli `q=11` is **`488,476 B / 500,000 B`** (`cad.worker 337,713 B`, `index 127,890 B`, `occt-wasm 22,873 B`) — only `1,524 B` below `490,000 B` Target (`11,524 B` reserve). Wave 32 Option A (`@sjcad/leather` zipper-channel/corners + rolled-handle/D-ring Box-X + `buildLeatherClosureForWorker` + `StudioDrawer`) projects `+3,500 to +5,500 B` gross Br11; skipping Stage 0A guarantees a `490,000 B` Target breach. Reclaiming `-4,500 to -7,500 B` upfront lands `<= 482,000–483,500 B` (`<= 484,000 B` Hard Cap, `>= 16,000 B` reserve) while keeping `occt-wasm@5.18.6-sjcad.3` frozen at `4,633,543 B` (`NO STAGE 0B REQUIRED`).
  2. **Proactive Worker Role-Split Headroom (`1,010,220 B` vs `1,050,000 B`):** Live `dist/knowledge/shop-catalogs-worker-v1.json` holds only `39,780 B` margin under `1,050,000 B`, whereas `P-01 = 347.565 ms` holds `12.435 ms` margin below `360 ms` Stretch. Proactively harmonizing `w12` caps (`worker 1,050,000 -> 1,150,000 B` at `L2487,2504`, canonical `1,400,000 -> 1,450,000 B` at `L1864,2055`) while **holding `main <= 650,000 B`** (`L2486,2503`) prevents an artificial mid-Track-C cap trip while preserving `P-01 <= 360 ms` Stretch (`<= 380 ms` Target).
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `0` domain `.ts` edits, **`0` edits to `main.ts`, `pwa-sw-plugin.ts`, `pwa-sw.test.ts`, `scripts/check-bundle-size.mjs`, `cad-client.ts`, `viewport/**`, or `styles.css`**, `P-01 <= 360 ms` Stretch / `<= 380 ms` Target, paired `P-11` (`auto <= 0.60 ms` Target / `<= 0.85 ms` Hard AND `smallest <= 1.00 ms` Watch / `<= 1.25 ms` XWayland Envelope + `0` `_B[` across all `21` `HOT_RAYCAST_METHODS`), and `0.0000%` drift across ALL `34/34` historical Layer 2 golden dirs (`01`–`34`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w32-stage0a` on `chore/wave-32-seam-prep` off post-plan `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 21 files):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,horology-panel,cam-panel,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/2026-12-15-wave-32-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/src/main.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/tests/pwa-sw.test.ts`, `packages/app/e2e/pwa-offline.spec.ts`, ALL historical Wave unit tests (`w16`–`w31`), `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, `scripts/check-bundle-size.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Based on the context above, reclaim `-4,500 to -7,500 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 482,000–483,500 B` Target** (**`<= 484,000 B` Hard Cap**, `>= 16,000 B` reserve vs `500,000 B`), expand `W15_STATIC_TABLE_SPECS` **`96 -> 98`** (`W32-R1a`, harvesting strictly the `2` verified live Wave 31 spring catalogs), harmonize Role-Split caps (`worker <= 1,150,000 B`, canonical `<= 1,450,000 B`, holding `main <= 650,000 B`), keep `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`) and `dist/sw.js <= 2,850 B`, verify live **`P-01 <= 360 ms` Stretch (`<= 380 ms` Target)** and paired **`P-11`** (`auto <= 0.60 ms` & `smallest <= 1.00 ms` Watch / `<= 1.25 ms` env, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`), keep ALL `W25-R4`–`W31-R4` AST soundness tests green, and pass `147/147` Layer 2 (`01`–`34`) with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W32-R1a`, `W32-R2..W32-R4`, `A28` §1.3–§1.4) until every target and hard cap is cleared:

1. **`W32-R1a` — Exact `96 -> 98` `W15_STATIC_TABLE_SPECS` (`-450 to -850 B`, `0` Domain `.ts` Edits):**
   - Append strictly these `2` verified live Wave 31 spring catalogs (`2,727 B` raw incl. tree-shaken `mkWire`/`mkDiscMat`) right after `packages/app/knowledge-pack-vite-plugin.ts:1410` (before closing `];` at `L1411`):
     1. `SPRING_WIRE_MATERIAL_CATALOG` (`packages/assembly/src/springs/helical-springs-fatigue-buckling.ts:139-147`, `kind: 'object'`, `sectionKey: 'springWireMaterialCatalog'`, `1,611 B` raw incl. `mkWire`)
     2. `BELLEVILLE_MATERIAL_CATALOG` (`packages/assembly/src/springs/belleville-disc-springs.ts:120-128`, `kind: 'object'`, `sectionKey: 'bellevilleMaterialCatalog'`, `1,116 B` raw incl. `mkDiscMat`)
   - **Explicit Exclusions:** Do NOT externalize `SPRING_BENCH_PRESETS` (100% tree-shaken -> `0 B` JS savings, dead JSON bloat) or `SPRING_BUCKLING_FIXITY_ALPHA` (`4` scalars, marginal). Never touch the permanently banned tables (`w12`), `externalizeUiDraftPresets()`, or `extraEmptyArrays`.
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1270` (`expect(W15_STATIC_TABLE_SPECS).toHaveLength(98)`) and add 1:1 Node-parity assertions for both sections.
2. **`W32-R2` — `cad.worker.ts` Cold Handler Compaction (`-2,200 to -3,500 B` — Primary Worker Lever):**
   - Compact repeated cold handler boilerplate inside `packages/app/src/worker/cad.worker.ts` (`356,665 B` / `9,567 L`, `166` top-level fns) — led by `handleBuildHorologyPart` (`L5032-5384`, `14,267 B`), `generateCamToolpathForContext` (`L6280-6575`, `11,714 B`), `handleRunSurfaceAnalysis` (`L2427-2665`, `10,771 B`), `evaluateMechanismsBench` (`L4124-4316`, `9,477 B`) + `evaluateSpringsBench` (`L4318-4517`, `8,387 B`), `handleBuildHg2Pair` (`L5696-5917`, `9,422 B`), **`handleBuildLeatherPattern` (`L1709-1941`, `9,148 B`) + `buildLeatherProductionForWorker` (`L1523-1607`, `3,967 B`) + `buildLeatherFormingForWorker` (`L1610-1707`, `3,991 B`)** (factoring shared leather-workbench payload/SVG/Markdown packaging directly reused by Track C's `buildLeatherClosureForWorker`!), `handleVerifyMachineArtifact` (`L9059-9245`, `8,208 B`), `handleExportTier13D` (`L4831-4997`, `7,600 B`), `handleExportHlrOrSetupPackage` (`L4666-4829`, `7,312 B`), `handleGenerateMillTurnToolpath` (`L7072-7263`, `7,210 B`), and `handleEvaluateLeatherDfm` (`L8545-8752`, `7,094 B`) (`52 -> 52` unchanged RPCs, `0` protocol edits, `0` domain edits, `K-08` determinism preserved).
3. **`W32-R3` — Cold UI Panel Consolidation (`-1,500 to -2,500 B` — Primary Main-Thread Lever):**
   - Consolidate repeated KPI-row, status-badge, unit-sync, and export wrappers across cold UI panels (`studio-drawer.ts`, `machinery-panel.ts`, `m3-construct-drafts.ts`, `property-manager-construct.ts`, `property-manager.ts`, `cam-panel.ts`, `horology-panel.ts`) onto `packages/app/src/ui/panel-helpers.ts` (`0` `main.ts`/viewport/rAF/`styles.css` edits, strictly preserving `studio-drawer.ts:1971-1978` `isProd`/`isForm`, `machinery-panel.ts` `mechanisms-bench`/`springs-belleville-bench`, `cam-panel.ts` `isWh`, `horology-panel.ts` `isChrono`/`isCaseRotor`, and `0.0000%` drift on `01`–`34`).
4. **`W32-R4` — Proactive Role-Split Cap Harmonization + Mandatory Two-Pass AST Refresh & Paired `P-11` Telemetry (`-350 to -650 B`):**
   - In `packages/app/tests/w12-stage0-catalog-hydration.test.ts`: harmonize canonical source cap at `L1864, L2055` (`1_400_000 -> 1_450_000`) and worker role-pack cap at `L2487, L2504` (`1_050_000 -> 1_150_000`), **strictly holding `main <= 650,000 B` at `L2486, L2503`**.
   - Strictly preserve `HOT_RAYCAST_METHODS` (`21` methods at `knowledge-pack-vite-plugin.ts:1648`), `PROP_ACCESS_MIN_LEN = 5` (`L1762`), `if (role !== 'main')` (`L2166`), `splitShopCatalogsByRole` (`L5797`), and ALL `W25-R4`–`W31-R4` AST soundness tests.
   - Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` into `shop-catalogs-v1.json`, and run Pass 2 production build (`0` rogue `chunkCopyBlocks`, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, source `<= 1,450,000 B`, `dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B`, `dist/knowledge/shop-catalogs-worker-v1.json <= 1,150,000 B`, redundant `dist/knowledge/shop-catalogs-v1.json` absent).
   - Log paired live `P-11` measurements under BOTH `SJCAD_HEADED_MONITOR=auto` (`<= 0.60 ms` Target / `<= 0.85 ms` Hard) AND `SJCAD_HEADED_MONITOR=smallest` (`<= 1.00 ms` Watch / `<= 1.25 ms` env), plus `P-01 <= 360 ms` Stretch (`<= 380 ms` Target).

## Non-Goals

- Do not add Wave 32 Leather Closure features, `Q-01` floor/shard edits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not edit `packages/app/src/main.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/tests/pwa-sw.test.ts`, `scripts/check-bundle-size.mjs`, any historical Wave unit tests (`w16`–`w31`), or any historical Layer 2 golden PNGs (`01`–`34`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-15-wave-32-stage-0a.md`:

```bash
npm run verify
node scripts/check-bundle-size.mjs
npx vitest run packages/app/tests/w12-stage0-catalog-hydration.test.ts packages/app/tests/pwa-sw.test.ts packages/app/tests/w29-leather-forming-seam-studio.test.ts packages/app/tests/w31-assembly-springs-belleville.test.ts
# Independent C libbrotlienc.so.1 verification (0 B diff) & node --check on all 3 dist/assets/*.js
# Programmatic JSON & role-split audit proving:
#   (a) public/knowledge/shop-catalogs-v1.json <= 1,450,000 B, dist/knowledge/shop-catalogs-main-v1.json <= 650,000 B, dist/knowledge/shop-catalogs-worker-v1.json <= 1,150,000 B, dist/knowledge/shop-catalogs-v1.json absent, 0 rogue/unused/dead/OOB/unclassified
#   (b) 0 _B[ / _b[ / _K[ / _P[ / _i( lookups across >= 21 audited AST decls for all 21 HOT_RAYCAST_METHODS in dist/assets/index-*.js
#   (c) git diff origin/main..HEAD -- packages/app/src/main.ts packages/app/src/worker/cad-client.ts packages/app/src/viewport/ packages/app/src/styles.css is empty!
# Paired live browser perf verification confirming P-01 <= 360 ms Stretch (<= 380 ms Target) AND paired P-11:
#   SJCAD_HEADED_MONITOR=auto (<= 0.60 ms Target / <= 0.85 ms Hard) AND SJCAD_HEADED_MONITOR=smallest (<= 1.00 ms Watch / <= 1.25 ms env)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # must be empty
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H28-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18`, `W32-R1a` & Role-Split Cap Pass:** App JS Brotli `q=11` is **`<= 484,000 B` Hard Cap** (Target `<= 482,000–483,500 B`, `>= 16,000 B` reserve) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`, `node --check` clean), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,850 B`, `W15_STATIC_TABLE_SPECS === 98` (strictly `SPRING_WIRE_MATERIAL_CATALOG` & `BELLEVILLE_MATERIAL_CATALOG`, `0` domain `.ts` edits), `w12` caps harmonized (`main <= 650,000 B`, `worker <= 1,150,000 B`, canonical `<= 1,450,000 B`), `0` edits to `main.ts`/`pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`/`cad-client.ts`/`viewport/**`/`styles.css`, and `0` rogue/unused/dead/OOB.
2. **`P-01`, Paired `P-11`, Soundness & Zero-Drift Pass:** `HOT_RAYCAST_METHODS.size === 21` (`L1648`) with `0` `_B[`/`_b[`/`_K[`/`_P[`/`_i(` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5` (`L1762`), `if (role !== 'main')` (`L2166`) intact, ALL `W25-R4`–`W31-R4` AST soundness tests pass, live `P-01 <= 360 ms` Stretch (`<= 380 ms` Target), paired `P-11` passes (`auto <= 0.60 ms` [`<= 0.85 ms` hard] & `smallest <= 1.00 ms` Watch [`<= 1.25 ms` env]), `npm run verify` passes (`0` warnings), and Layer 2 `01`–`34` passes `147/147` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H28-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
