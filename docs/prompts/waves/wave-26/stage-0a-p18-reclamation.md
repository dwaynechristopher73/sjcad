# Wave 26 Stage 0A — `W26-STAGE0A-P18-RECLAMATION` (`chore/wave-26-seam-prep`) — Mandatory `P-18` Reclamation (`<= 484,500 B` Hard Cap / `<= 482,000–484,000 B` Target, `67 -> 72+` Tables, `+0 B` Frozen WASM, Preserving `e8c435e` `P-11 <= 0.90 ms`, `e953436` Two-Pass Keys & `W25-R4` AST Soundness, `123/123` Layer 2 `01`–`28` `0.0000%` Drift)

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 26 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 038](../../../decisions/038-wave-26-v1-15-architecture.md) §1 · [A22](../../../analysis/A22-wave-26-p18-headroom-and-v1-15-metrology.md) §1 & Brief `H22-T1` · [WAVE-26-MANIFEST.md](./WAVE-26-MANIFEST.md).
- **Why Stage 0A Is Mandatory:** At `v1.14.0` (`4828c3d` / `7d616ef`), App JS Brotli `q=11` is **`489,478 B / 500,000 B`** (`cad.worker` `331,445 B`, `index` `135,160 B`, `occt-wasm` wrapper `22,873 B`) — only **`522 B` below the `490,000 B` Target** (`10,522 B` reserve vs `500,000 B`). Wave 26 Option A projects `+3,200 to +5,000 B` Br11; reclaiming `-5,000 to -7,500 B` upfront keeps final `v1.15.0` comfortably under `490,000 B` while preserving frozen `occt-wasm@5.18.6-sjcad.3` (`4,633,543 B`, `NO STAGE 0B REQUIRED`).
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `P-11 <= 0.90 ms` target (`<= 1.00 ms` hard watch), `0` edits to `viewport/**` or `packages/kernel/**`, `0.0000%` pixel drift across all `28/28` historical Layer 2 golden dirs (`01`–`28`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w26-stage0a` on `chore/wave-26-seam-prep` off post-plan `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 21 files):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/{panel-helpers,horology-panel,studio-drawer,cam-panel,machinery-panel,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-26-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/src/main.ts`, `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `scripts/check-bundle-size.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Based on the context above, reclaim `-5,000 to -7,500 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 482,000–484,000 B` Target** (**`<= 484,500 B` Hard Cap**, `>= 15,500 B` reserve vs `500,000 B`) while keeping `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`), `dist/sw.js <= 2,800 B`, `P-11 <= 0.90 ms`, all `4` `W25-R4` AST compiler-soundness proofs green, `0` rogue keys in `shop-catalogs-v1.json`, and `123/123` Layer 2 (`01`–`28`) PASS with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W26-R1..W26-R4`, `A22` §1.3) in priority order until reaching `<= 482,000–484,000 B` Target (`<= 484,500 B` Hard Cap):

1. **`W26-R1` — Newly Bundled Wave 25 Horology Zero-Init-Deref Static Tables (`-2,200 to -3,400 B`, `67 -> 72+` `W15_STATIC_TABLE_SPECS`, `0` domain `.ts` edits):**
   - Externalize all `5` verified Pass-1-bundled zero-init-deref Wave 25 tables (`12,202 B` raw source) into `shop-catalogs-v1.json` via `W15_STATIC_TABLE_SPECS` (`packages/app/knowledge-pack-vite-plugin.ts:814`):
     1. `CALIBER_CHRONOMETRY_PRESETS` (`packages/horology/src/chronometry/balance-escapement-chronometry.ts:1291`, `7,335 B` raw; pure numeric expressions `80/12`, `75/12`, `10.6/3` evaluate identically to JSON floats)
     2. `MAINSPRING_ALLOY_CATALOG` (`packages/horology/src/chronometry/mainspring-barrel.ts:96`, `1,910 B` raw)
     3. `ISO_3159_THRESHOLDS` (`packages/horology/src/chronometry/balance-escapement-chronometry.ts:114`, `1,316 B` raw)
     4. `HAIRSPRING_ALLOY_CATALOG` (`packages/horology/src/chronometry/balance-escapement-chronometry.ts:57`, `1,309 B` raw)
     5. `CHRONO_PRESET_UI_DEFAULTS` (`packages/app/src/ui/horology-panel.ts:194`, `332 B` raw)
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts` (`L1117` `expect(W15_STATIC_TABLE_SPECS).toHaveLength(72+)` + 1:1 Node-parity assertions for every newly externalized table).
   - **Explicitly exclude** `DEFAULT_POISE_AMPLITUDES_DEG` (references module-const `POISE_NULL_AMPLITUDE_DEG` in its initializer), all `6` banned table groups (`L1119-1131`: `DIALECT_DESCRIPTORS`, `ALL_ASSEMBLY_MATE_KINDS_V2`, `XCAF_GEOM_TOL_CODE_TO_KIND`, `REQUIRED_KIND_SEQUENCE_KEYS`/`OPTIONAL_KIND_SEQUENCE_KEYS`, `PRESET_DIRECTIONS`, `NIHS_20_02_CLASSICAL_REFERENCE`/`LACING_PATTERN_PHYSICS`/`PRECISION_PROFILES`), `INITIAL_FEATURES`, `REQUEST_HANDLERS`, `PARAMETER_UNIT_DEFINITIONS`, and any tree-shaken table with `0` Pass-1 bundle occurrences.
2. **`W26-R2` — `cad.worker.ts` Cold Handler & Wave 25 Boilerplate Compaction (`-1,500 to -2,500 B`):**
   - Factor repeated chronometry/workholding/specialty validation, response-envelope construction, warning/summary string assembly, and fallback glue across cold request handlers inside `packages/app/src/worker/cad.worker.ts` (`331,445 B` Br11, `67.71%` of App JS) into compact internal helpers.
   - Preserve exact RPC contracts (`52 -> 52` unchanged Worker RPCs, zero protocol edits, identical response payloads and `K-08` determinism).
3. **`W26-R3` — UI Panel Helper Consolidation (`-1,000 to -1,800 B`):**
   - Lift duplicated DOM row/field builders, unit-display-sync loops, badge/warning card renderers, and preset-apply glue across `horology-panel.ts`, `studio-drawer.ts`, `cam-panel.ts`, `machinery-panel.ts`, and related UI panels onto `packages/app/src/ui/panel-helpers.ts`.
   - Confirm Wave 25 `horo-chrono-*` copy strings route cleanly through `copyTable`/`shortCopyTable`/`tinyCopyTable`.
4. **`W26-R4` — Cold-Only Lossless AST Packing Audit & Mandatory Two-Pass Refresh (`-800 to -1,500 B`):**
   - Audit cold-only (`cad.worker` and non-hot UI panels) lossless packing opportunities in `knowledge-pack-vite-plugin.ts` while strictly preserving:
     - **`e8c435e` Hot-Path Guard:** All `18` `HOT_RAYCAST_METHODS` (`L1467-1486`), the `.intersectTriangle(` guard (`L1972-1975`), and `if (role !== 'main')` (`L1937`) MUST remain intact (`0` `_B[...]` lookups inside any of those `18` hot methods in built `index-*.js`).
     - **`PROP_ACCESS_MIN_LEN = 5` (`L1566`):** Never lower below `5`.
     - **ALL `4` `W25-R4` AST Compiler-Soundness Invariants (`w12-stage0-catalog-hydration.test.ts:1302-1388`):** Preserve short-circuit ternary RHS, arrow/catch unused `p` shadowing, and non-numeric `for (...; s += 1)` preservation verbatim.
   - **Mandatory Two-Pass Catalog Refresh (`e953436` Discipline):** Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` into `shop-catalogs-v1.json`, and run Pass 2 production build. Single-pass `collectChunkCopyBlocks` and any rogue top-level `chunkCopyBlocks` key are strictly forbidden (`0` rogue keys, `0` unused blocks, `0` OOB indices).

## Non-Goals

- Do not add Wave 26 Leathercraft production features, `Q-01` floor edits, `Q-04` lint splits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not split beyond `3` `.js` assets or weaken `scripts/check-bundle-size.mjs` caps.
- Do not modify any historical Layer 2 golden PNGs (`01`–`28`).

## Verification Protocol & Dual Build-Gate Sign-Off

Run and capture full evidence in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-26-stage-0a.md`:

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

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H22-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18` & Two-Pass Catalog Pass:** App JS Brotli `q=11` is **`<= 484,500 B` Hard Cap** (Target `<= 482,000–484,000 B`) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,800 B`, `W15_STATIC_TABLE_SPECS >= 72` (`DEFAULT_POISE_AMPLITUDES_DEG` and all `6` banned table groups excluded), and `0` rogue `chunkCopyBlocks` key / `0` unused / `0` OOB.
2. **`e8c435e` `P-11`, `W25-R4` & Zero-Drift Pass:** All `18` `HOT_RAYCAST_METHODS` have `0` `_B[...]` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5`, all `4` `W25-R4` AST soundness checks pass, live `P-11 <= 0.90 ms` (`<= 1.00 ms` hard), `npm run verify` passes with `0` warnings, and Layer 2 `01`–`28` passes `123/123` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H22-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
