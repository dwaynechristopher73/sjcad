# Wave 25 Stage 0A — `W25-STAGE0A-P18-RECLAMATION` (`chore/wave-25-seam-prep`) — Mandatory `P-18` Reclamation (`<= 484,500 B` Hard Cap / `<= 482,000–484,000 B` Target, `+0 B` Frozen WASM, Preserving `e8c435e` `P-11 <= 0.90 ms` & `e953436` Two-Pass Keys, `119/119` Layer 2 `01`–`27` `0.0000%` Drift)

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 25 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 037](../../../decisions/037-wave-25-v1-14-architecture.md) §1 · [A21](../../../analysis/A21-wave-25-p18-headroom-and-v1-14-metrology.md) §1 & Brief `H21-T1` · [WAVE-25-MANIFEST.md](./WAVE-25-MANIFEST.md).
- **Why Stage 0A Is Mandatory:** At `v1.13.0` (`c78836e` / `e953436`), App JS Brotli `q=11` is **`489,961 B / 500,000 B`** (`cad.worker` `330,842 B`, `index` `136,246 B`, `occt-wasm` wrapper `22,873 B`) — only **`39 B` below the `490,000 B` Target** (`10,039 B` reserve vs `500,000 B`). Wave 25 Option B projects `+3,500 to +5,500 B` Br11; reclaiming `-6,000 to -8,000 B` upfront keeps final `v1.14.0` comfortably under `490,000 B` while preserving frozen `occt-wasm@5.18.6-sjcad.3` (`4,633,543 B`, `NO STAGE 0B REQUIRED`).
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `P-11 <= 0.90 ms` target (`<= 1.00 ms` hard watch), `0` edits to `viewport/**` or `packages/kernel/**`, `0.0000%` pixel drift across all `27/27` historical Layer 2 golden dirs (`01`–`27`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w25-stage0a` on `chore/wave-25-seam-prep` off post-plan `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/{panel-helpers,cam-panel,horology-panel,machinery-panel,studio-drawer,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-25-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/src/main.ts`, `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `scripts/check-bundle-size.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Reclaim `-6,000 to -8,000 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 482,000–484,000 B` Target** (**`<= 484,500 B` Hard Cap**, `>= 15,500 B` reserve vs `500,000 B`) while keeping `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`), `dist/sw.js <= 2,800 B`, `P-11 <= 0.90 ms`, `0` rogue keys in `shop-catalogs-v1.json`, and `119/119` Layer 2 (`01`–`27`) PASS with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W25-R1..W25-R4`, `A21` §1.3) in priority order until reaching `<= 482,000–484,000 B` Target (`<= 484,500 B` Hard Cap):

1. **`W25-R1` — Newly Bundled Wave 24 & Remaining Zero-Init-Deref Static Tables (`-700 to -1,300 B`, `58 -> 63+` `W15_STATIC_TABLE_SPECS`, `0` domain `.ts` edits):**
   - Inspect Pass-1 bundle presence before externalizing so zero dead hydrators are injected. Candidate tables verified in `/tmp/sjcad-w25-plan`:
     - `WORKHOLDING_MACHINE_ENVELOPES` (`packages/cam/src/workholding/multi-setup-workholding.ts:108`)
     - `KURT_D688_VISE_DEFAULTS_MM` (`packages/cam/src/workholding/multi-setup-workholding.ts:125`)
     - `WCS_ORDER` (`multi-setup-workholding.ts:130`) & `WCS_TO_INDEX` (`packages/cam/src/workholding/probing-and-pickup.ts:56`)
     - `CONTENT_TYPES_XML` (`packages/interchange/src/3d/threemf-exporter.ts:89`) & `RELS_XML` (`L98`) if not already absorbed by `copyTable`
     - `POINTER_TOOLS` (`packages/app/src/ui/sketch-advanced-popover.ts:53`) & `OPERATION_LAYERS` (`packages/interchange/src/2d/export-2d-ir.ts:17`) if zero-init-deref verified
   - Update `W15_STATIC_TABLE_SPECS` (`knowledge-pack-vite-plugin.ts:814`) and exact count/parity assertions in `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1041-1054`.
   - Keep all `6` banned table groups (`DIALECT_DESCRIPTORS`, `ALL_ASSEMBLY_MATE_KINDS_V2`, `XCAF_GEOM_TOL_CODE_TO_KIND`, `REQUIRED_KIND_SEQUENCE_KEYS`/`OPTIONAL_KIND_SEQUENCE_KEYS`, `PRESET_DIRECTIONS`, `NIHS_20_02_CLASSICAL_REFERENCE`/`LACING_PATTERN_PHYSICS`/`PRECISION_PROFILES`) plus `INITIAL_FEATURES`, `REQUEST_HANDLERS`, `PARAMETER_UNIT_DEFINITIONS`, and dead tree-shaken tables strictly excluded.
2. **`W25-R2` — `cad.worker.ts` Cold Handler Boilerplate Compaction (`-2,000 to -3,200 B`):**
   - Factor repeated cold request validation, error-envelope formatting, summary string builders, and result-assembly glue across Wave 18–24 handlers inside `packages/app/src/worker/cad.worker.ts` into shared internal cold helpers.
   - Preserve exact RPC contracts (`52 -> 52` unchanged Worker RPCs, zero protocol edits, identical response payloads and `K-08` determinism).
3. **`W25-R3` — UI Panel Helper Consolidation (`-1,500 to -2,500 B`):**
   - Consolidate duplicated local panel-construction closures (`mkF`, `mkB`, `sel`, `makeNumInput`, `bindLen`, unit-display-sync loops, summary formatters) across `cam-panel.ts`, `horology-panel.ts`, `machinery-panel.ts`, `studio-drawer.ts`, and related UI panels onto `packages/app/src/ui/panel-helpers.ts`.
   - Confirm Wave 24 `cam-panel.ts` workholding/probing copy strings route cleanly through `copyTable`/`shortCopyTable`/`tinyCopyTable`.
4. **`W25-R4` — Cold-Only Lossless AST Packing Audit & Mandatory Two-Pass Refresh (`-1,800 to -3,000 B`):**
   - Audit cold-only (`cad.worker` and non-hot UI panels) lossless packing opportunities in `knowledge-pack-vite-plugin.ts` while strictly preserving:
     - **`e8c435e` Hot-Path Guard:** All `18` `HOT_RAYCAST_METHODS` (`L1396`) and the `role !== 'main'` pre-hydration Three.js class guard MUST remain intact (`0` `_B[...]` lookups inside any of those `18` hot methods in built `index-*.js`).
     - **`PROP_ACCESS_MIN_LEN = 5` (`L1495`):** Never lower below `5`.
   - **Mandatory Two-Pass Catalog Refresh (`e953436` Discipline):** Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1` to build raw chunks, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` into `shop-catalogs-v1.json`, and run Pass 2 production build. Single-pass `collectChunkCopyBlocks` and any rogue `chunkCopyBlocks` key are **strictly forbidden** (`0` rogue keys, `0` unused blocks, `0` OOB indices).

## Non-Goals

- Do not add Wave 25 Horology chronometry features, `Q-01` floor edits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not split beyond `3` `.js` assets or weaken `scripts/check-bundle-size.mjs` caps.
- Do not modify any historical Layer 2 golden PNGs (`01`–`27`).

## Verification Protocol & Dual Build-Gate Sign-Off

Run and capture full evidence in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-25-stage-0a.md`:

```bash
npm run verify
node scripts/check-bundle-size.mjs
npx vitest run packages/app/tests/w12-stage0-catalog-hydration.test.ts
# Independent C libbrotlienc.so.1 verification & bundle syntax check (node --check on all 3 dist/assets/*.js)
# AST/bundle check proving:
#   (a) 0 _B[ lookups inside all 18 HOT_RAYCAST_METHODS in dist/assets/index-*.js
#   (b) shop-catalogs-v1.json has chunkCopyBlocksMain + chunkCopyBlocksWorker, 0 rogue 'chunkCopyBlocks' key, 0 unused, 0 OOB
# Live P-11 hover-pick latency verification confirming P-11 <= 0.90 ms target (<= 1.00 ms hard watch)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # must be empty
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H21-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18` & Two-Pass Catalog Pass:** App JS Brotli `q=11` is **`<= 484,500 B` Hard Cap** (Target `<= 482,000–484,000 B`) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,800 B`, `0` rogue `chunkCopyBlocks` key / `0` unused / `0` OOB, and all `6` banned table groups excluded.
2. **`e8c435e` `P-11` & Zero-Drift Pass:** All `18` `HOT_RAYCAST_METHODS` have `0` `_B[...]` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5`, live `P-11 <= 0.90 ms` (`<= 1.00 ms` hard), `npm run verify` passes with `0` warnings, and Layer 2 `01`–`27` passes `119/119` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H21-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
