# Wave 27 Stage 0A — `W27-STAGE0A-P18-RECLAMATION` (`chore/wave-27-seam-prep`) — Mandatory `P-18` Reclamation (`<= 484,500 B` Hard Cap / `<= 482,000–484,000 B` Target, `72 -> 77` Tables), `W27-R4` Lossless `d.o` Pruning + `d.s: number[][]` Deduplication (`shop-catalogs-v1.json <= 1,260,000 B`, `P-01 <= 380 ms`), `+0 B` Frozen WASM, Preserving `e8c435e` `P-11 <= 0.90 ms`, `e953436` Two-Pass Keys & `W25-R4`/`W26-R4` AST Soundness (`127/127` Layer 2 `01`–`29` `0.0000%` Drift)

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 27 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 039](../../../decisions/039-wave-27-v1-16-architecture.md) §1 · [A23](../../../analysis/A23-wave-27-p18-headroom-and-v1-16-metrology.md) §1 & Brief `H23-T1` · [WAVE-27-MANIFEST.md](./WAVE-27-MANIFEST.md).
- **Why Stage 0A Is Mandatory (Two Independent Triggers):**
  1. **`P-18` Soft-Target Breach:** At `v1.15.0` (`490d62f` / `b521eaf`), App JS Brotli `q=11` is **`490,237 B / 500,000 B`** (`cad.worker` `333,722 B`, `index` `133,642 B`, `occt-wasm` wrapper `22,873 B`) — **`+237 B` above the `490,000 B` Target** (`9,763 B` reserve vs `500,000 B`). Wave 27 Option B projects `+3,400 to +5,400 B` gross Br11; reclaiming `-5,700 to -9,300 B` upfront keeps final `v1.16.0` comfortably under `490,000 B` while preserving frozen `occt-wasm@5.18.6-sjcad.3` (`4,633,543 B`, `NO STAGE 0B REQUIRED`).
  2. **`P-01` `.o` Explosion (`W26-R4` Root Cause):** `resolveSubArrayId` (`packages/app/knowledge-pack-vite-plugin.ts:3298-3308`) leaves `4,106` dead `.o` entries (`241,023 B`) and re-expands `715,326 B` of already-indexed strings by value, inflating `shop-catalogs-v1.json` from `1,282,285 B -> 1,855,563 B` (fetched & parsed twice at boot) and pushing `P-01` from `366.74 ms -> 474.27 ms`. Lossless `d.o` pruning + compact `d.s: number[][]` integer-ID sub-arrays shrinks `shop-catalogs-v1.json` by `-636 KB` (`~1,219 KB <= 1,260,000 B`) and restores **`P-01 <= 380 ms` Target (`<= 410 ms` Hard Watch)**.
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `P-11 <= 0.90 ms` target (`<= 1.00 ms` hard watch), `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/domain `.ts`, `0.0000%` pixel drift across all `29/29` historical Layer 2 golden dirs (`01`–`29`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w27-stage0a` on `chore/wave-27-seam-prep` off post-plan `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 21 files):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,horology-panel,cam-panel,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-27-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/src/main.ts`, `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `scripts/check-bundle-size.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Based on the context above, reclaim `-5,700 to -9,300 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 482,000–484,000 B` Target** (**`<= 484,500 B` Hard Cap**, `>= 15,500 B` reserve vs `500,000 B`) AND execute `W27-R4` lossless `d.o` pruning + `d.s: number[][]` deduplication to shrink `shop-catalogs-v1.json <= 1,260,000 B` and restore **`P-01 <= 380 ms` Target (`<= 410 ms` Hard Watch)**, while keeping `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`), `dist/sw.js <= 2,800 B`, `P-11 <= 0.90 ms`, ALL `W25-R4`/`W26-R4` AST compiler-soundness proofs green, `0` rogue keys / `0` dead `.o`/`.s` in `shop-catalogs-v1.json`, and `127/127` Layer 2 (`01`–`29`) PASS with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W27-R1..W27-R4`, `A23` §1.2 & §1.4) until meeting EVERY target and hard cap:

1. **`W27-R1` — Newly Bundled Wave 26 Leather & UI Zero-Init-Deref Static Tables (`-900 to -1,500 B`, `72 -> 77` `W15_STATIC_TABLE_SPECS`, `0` domain `.ts` edits):**
   - Externalize all `5` verified Pass-1-bundled zero-init-deref Wave 26 tables (`3,730 B` raw incl. tree-shaken `mkFastener`/`mkRegion` helpers) into `shop-catalogs-v1.json` via `W15_STATIC_TABLE_SPECS` (`packages/app/knowledge-pack-vite-plugin.ts:814`):
     1. `LEATHER_FASTENER_CATALOG` (`packages/leather/src/production/contoured-grading-and-lacing.ts:63`, `1,262 B` raw)
     2. `HIDE_CUT_REGION_CATALOG` (`packages/leather/src/production/hide-yield-and-shop-costing.ts:40`, `1,250 B` raw)
     3. `STANDARD_CHICAGO_POST_LENGTHS_MM` (`packages/leather/src/production/contoured-grading-and-lacing.ts:51`, `134 B` raw)
     4. `STANDARD_RIVET_POST_LENGTHS_MM` (`packages/leather/src/production/contoured-grading-and-lacing.ts:52`, `133 B` raw)
     5. `SPECIALTY_DEFAULTS` (`packages/app/src/ui/studio-drawer.ts:119`, `325 B` raw)
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts` (`L1137` `expect(W15_STATIC_TABLE_SPECS).toHaveLength(77)` + 1:1 Node-parity assertions for all `5` newly externalized tables).
   - **Explicitly exclude** all `10` banned tables across the `6` banned table groups (`L1139-1151`: `DIALECT_DESCRIPTORS`, `ALL_ASSEMBLY_MATE_KINDS_V2`, `XCAF_GEOM_TOL_CODE_TO_KIND`, `REQUIRED_KIND_SEQUENCE_KEYS`, `OPTIONAL_KIND_SEQUENCE_KEYS`, `PRESET_DIRECTIONS`, `NIHS_20_02_CLASSICAL_REFERENCE`, `LACING_PATTERN_PHYSICS`, `PRECISION_PROFILES`, `DEFAULT_POISE_AMPLITUDES_DEG`) and any module-init-dereferenced or tree-shaken table.
2. **`W27-R2` — `cad.worker.ts` Cold Handler & Wave 26 Boilerplate Compaction (`-2,000 to -3,200 B`):**
   - Factor repeated leather-production, assembly, and CAM request validation, report-envelope assembly, numeric clamping, and warning-formatting boilerplate across cold request handlers inside `packages/app/src/worker/cad.worker.ts` (`333,722 B` Br11, `68.07%` of App JS) into compact internal helpers.
   - Preserve exact RPC contracts (`52 -> 52` unchanged Worker RPCs, zero protocol edits, identical response payloads and `K-08` determinism).
3. **`W27-R3` — UI Panel Helper Consolidation (`-1,800 to -2,800 B`):**
   - Lift duplicated labeled-input builders, contextual mode-visibility toggles, KPI/badge card emitters, and unit-synced readouts across `studio-drawer.ts` (`95,284 B`, `+7,121 B` in W26), `machinery-panel.ts` (`65,067 B`), `cam-panel.ts`, `horology-panel.ts`, and related cold UI panels onto `packages/app/src/ui/panel-helpers.ts` (`0` edits to `main.ts`, `0` viewport/rAF edits, `0.0000%` drift on `01`–`29`).
4. **`W27-R4` — Lossless `d.o` Dead-Entry Pruning + Compact `d.s: number[][]` Sub-Array Table & Cold AST Refresh (`-1,000 to -1,800 B` JS Br11 + `-636 KB` Raw JSON -> `P-01 <= 380 ms`):**
   - In `packages/app/knowledge-pack-vite-plugin.ts` (`collectChunkCopyBlocks` `L3298-3386` and `optimizeChunkWithCopyBlocks` `L3953-4375`), keep `d.o` strictly for reachable non-sub-array literals and encode `resolveSubArrayId` sub-arrays in topologically ordered integer-ID rows **`d.s: number[][]`** (negative IDs `-(d.o.length + idx + 1)`), pruning all unreferenced dead `.o`/`.s` entries and hydrating `d.s` at runtime via a single factored decode helper (`const a=globalThis.__sjA,o=d.o?d.o.slice():[],f=i=>i<0?o[-i-1]:a[i];d.s?.forEach(r=>o.push(r.map(f)));`).
   - Add explicit Vitest assertions in `packages/app/tests/w12-stage0-catalog-hydration.test.ts` verifying `100%` lossless `d.o`+`d.s` round-trip hydration, `0` dead unreferenced `.o`/`.s` entries, and `shop-catalogs-v1.json <= 1,260,000 B`.
   - Strictly preserve:
     - **`e8c435e` Hot-Path Guard:** All `18` `HOT_RAYCAST_METHODS` (`L1498-1517`), `.intersectTriangle(` (`L2012, L3191`), and `if (role !== 'main')` (`L1974`) (`0` `_B[`/`_b[`/`_i(` lookups inside all `18` hot methods in built `index-*.js`).
     - **`PROP_ACCESS_MIN_LEN = 5` (`L1597`):** Never lower below `5`.
     - **ALL `W25-R4` & `W26-R4` AST Compiler-Soundness Invariants (`w12-stage0-catalog-hydration.test.ts:1323-1675`).**
   - **Mandatory Two-Pass Catalog Refresh (`e953436` Discipline):** Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` into `shop-catalogs-v1.json`, and run Pass 2 production build (`0` rogue `chunkCopyBlocks` key, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB).

## Non-Goals

- Do not add Wave 27 Industrial Machinery features, `Q-01` floor edits, `cam-probing-pickup` splits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not split beyond `3` `.js` assets or weaken `scripts/check-bundle-size.mjs` caps.
- Do not modify any historical Layer 2 golden PNGs (`01`–`29`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-27-stage-0a.md`:

```bash
npm run verify
node scripts/check-bundle-size.mjs
npx vitest run packages/app/tests/w12-stage0-catalog-hydration.test.ts
# Independent C libbrotlienc.so.1 verification & node --check on all 3 dist/assets/*.js
# Programmatic JSON & bundle check proving:
#   (a) shop-catalogs-v1.json <= 1,260,000 B raw, chunkCopyBlocksMain + chunkCopyBlocksWorker present, 0 rogue 'chunkCopyBlocks', 0 unused b, 0 dead .o/.s, 0 OOB
#   (b) 0 _B[ / _b[ / _i( lookups inside all 18 HOT_RAYCAST_METHODS in dist/assets/index-*.js
# Live browser perf verification confirming P-01 <= 380 ms target (<= 410 ms hard watch) AND P-11 <= 0.90 ms target (<= 1.00 ms hard watch)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # must be empty
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H23-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18`, `W27-R4` & Two-Pass Catalog Pass:** App JS Brotli `q=11` is **`<= 484,500 B` Hard Cap** (Target `<= 482,000–484,000 B`) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,800 B`, `W15_STATIC_TABLE_SPECS === 77` (all `10` banned tables excluded), `shop-catalogs-v1.json <= 1,260,000 B` raw with `0` rogue `chunkCopyBlocks` / `0` unused `b` / `0` dead `.o`/`.s` / `0` OOB, and lossless `d.o`+`d.s` round-trip verified.
2. **`P-01`, `e8c435e` `P-11`, `W25-R4`/`W26-R4` & Zero-Drift Pass:** Live `P-01 <= 380 ms` Target (`<= 410 ms` Hard Watch), live `P-11 <= 0.90 ms` (`<= 1.00 ms` Hard Watch), all `18` `HOT_RAYCAST_METHODS` have `0` `_B[`/`_b[`/`_i(` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5`, all `W25-R4`/`W26-R4` AST soundness tests pass, `npm run verify` passes with `0` warnings, and Layer 2 `01`–`29` passes `127/127` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H23-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
