# Wave 28 Stage 0A — `W28-STAGE0A-P18-RECLAMATION` (`chore/wave-28-seam-prep`) — Mandatory `P-18` Reclamation (`<= 484,500 B` Hard Cap / `<= 482,000–484,000 B` Target, `W28-R1a` `77 -> 83` Assembly Tables, `W28-R2..W28-R4`), `HOT_RAYCAST_METHODS` (`18 -> 21`) & Read-Only `P-11` A/B Diagnostic (`<= 0.90 ms` Target / `<= 1.00 ms` Watch), `shop-catalogs-v1.json <= 1,180,000 B`, `P-01 <= 380 ms`, `+0 B` Frozen WASM & `131/131` Layer 2 `01`–`30` `0.0000%` Drift

## Context

- **Role:** `@washington` / `@continental-builder` (Lead Builder — Wave 28 Mandatory Sequential Stage 0A).
- **Authority:** [ADR 040](../../../decisions/040-wave-28-v1-17-architecture.md) §1 · [A24](../../../analysis/A24-wave-28-p18-headroom-and-v1-17-metrology.md) §1–§2 & Brief `H24-T1` · [WAVE-28-MANIFEST.md](./WAVE-28-MANIFEST.md).
- **Why Stage 0A Is Mandatory (Two Empirical Triggers):**
  1. **Thin `P-18` Reserve Below Target:** At `v1.16.0` (`510d556` / `6436176`), App JS Brotli `q=11` is **`489,376 B / 500,000 B`** (`cad.worker` `335,338 B`, `index` `131,165 B`, `occt-wasm` wrapper `22,873 B`) — only **`624 B` below the `490,000 B` Target** (`10,624 B` reserve vs `500,000 B`). Wave 28 Option D projects `+2,800 to +4,400 B` gross Br11; reclaiming `-4,900 to -8,300 B` upfront keeps final `v1.17.0` cleanly `<= 490,000 B` while preserving frozen `occt-wasm@5.18.6-sjcad.3` (`4,633,543 B`, `NO STAGE 0B REQUIRED`).
  2. **`P-11` Hover-Pick Hard Watch (`1.00 ms`) & `HOT_RAYCAST_METHODS` Gap:** Forensic audit (`A24` §2.2) proved `HOT_RAYCAST_METHODS` (`packages/app/knowledge-pack-vite-plugin.ts:1530-1549`, `18` methods) guards `setHoveredFace`/`setHoveredEdge` but omits their inner loops **`hitTestEdge`** (`topology-picker.ts:523`), **`setEdges`** (`L115`), and **`setFaces`** (`L222`), while PR `#222` (`--ozone-platform=x11`) added an XWayland compositor shift. Expanding `HOT_RAYCAST_METHODS` **`18 -> 21`** permanently seals the AST gap and a read-only A/B timing (`SJCAD_HEADED_MONITOR=auto` vs `smallest`) quantifies the XWayland delta cleanly without reverting PR `#222`.
- **Precision & Performance Invariants:** Zero geometric/behavioral changes (`horology`/`machining`/`leather` precision profiles untouched), `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/domain `.ts`, `shop-catalogs-v1.json <= 1,180,000 B`, `P-01 <= 380 ms` Target (`<= 410 ms` Watch), `P-11 <= 0.90 ms` Target (`<= 1.00 ms` Watch), `0.0000%` pixel drift across ALL `30/30` historical Layer 2 golden dirs (`01`–`30`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w28-stage0a` on `chore/wave-28-seam-prep` off post-plan `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 21 files):**
  - `packages/app/knowledge-pack-vite-plugin.ts`
  - `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,horology-panel,cam-panel,m3-construct-drafts,property-manager-construct,property-manager,ribbon,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,timeline,leather-dfm-panel,state}.ts`
  - `docs/handoffs/sessions/2026-12-13-wave-28-stage-0a.md` *(`[NEW]`)*
- **Forbidden:** Any domain package `.ts` file (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `packages/app/src/main.ts`, `packages/app/src/worker/{protocol,cad-client}.ts`, `packages/app/src/viewport/**`, `scripts/check-bundle-size.mjs`, `wasm/**`, `docs/handson/goldens/**`, Coordinator-Only files (`CURRENT-STATE.md`, `NEXT-CHAT.md`, `SCORECARD.md`, etc.).

## Goal

Based on the context above, reclaim `-4,900 to -8,300 B` Brotli `q=11` App JS across strictly `3` `.js` assets to land **`<= 482,000–484,000 B` Target** (**`<= 484,500 B` Hard Cap**, `>= 15,500 B` reserve vs `500,000 B`), expand `W15_STATIC_TABLE_SPECS` **`77 -> 83`** (`W28-R1a`), expand `HOT_RAYCAST_METHODS` **`18 -> 21`** with `0` `_B[`/`_b[`/`_K[`/`_P[`/`_i(` lookups in built `index-*.js`, keep `shop-catalogs-v1.json <= 1,180,000 B` (`0` rogue/unused/dead/OOB), keep `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` (`+0 B`) and `dist/sw.js <= 2,800 B`, verify live `P-01 <= 380 ms` and `P-11 <= 0.90 ms` Target (`<= 1.00 ms` Watch, logging `auto` vs `smallest` A/B), keep ALL `W25-R4`/`W26-R4`/`W27-R4` AST soundness tests green, and pass `131/131` Layer 2 (`01`–`30`) with `0.0000%` drift.

## Technical Specification

Execute the four lossless, cold-only workstreams (`W28-R1a`, `W28-R2..W28-R4`, `A24` §1.4 & §2.3) until EVERY target and hard cap is cleared:

1. **`W28-R1a` — ALL `6` Live Bundled Wave 27 `@sjcad/assembly/src/mechanisms/` Zero-Init-Deref Static Tables (`-1,400 to -2,200 B`, `77 -> 83` `W15_STATIC_TABLE_SPECS`, `0` domain `.ts` edits):**
   - Externalize all `6` verified zero-init-deref Wave 27 tables (`5,899 B` raw incl. tree-shaken helpers `mkBolt`/`mkLube`/`mkMember`/`mkKey`/`mkShaft`/`mkPreset`) into `shop-catalogs-v1.json` via `W15_STATIC_TABLE_SPECS` (`packages/app/knowledge-pack-vite-plugin.ts:814-1293`):
     1. `BOLT_PROPERTY_CLASS_CATALOG` (`packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts:136-143`, `982 B` w/ `mkBolt`)
     2. `BOLT_LUBRICATION_CATALOG` (`bolted-joint-and-shaft-keyway.ts:145-152`, `858 B` w/ `mkLube`)
     3. `CLAMPED_MEMBER_MATERIAL_CATALOG` (`bolted-joint-and-shaft-keyway.ts:154-160`, `894 B` w/ `mkMember`)
     4. `PARALLEL_KEY_CATALOG` (`bolted-joint-and-shaft-keyway.ts:162-168`, `881 B` w/ `mkKey`)
     5. `SHAFT_MATERIAL_CATALOG` (`bolted-joint-and-shaft-keyway.ts:170-176`, `839 B` w/ `mkShaft`)
     6. `PLANAR_MECHANISM_PRESETS` (`packages/assembly/src/mechanisms/planar-kinematics.ts:149-153`, `1,445 B` w/ default consts & `mkPreset`)
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts` (`L1174` `expect(W15_STATIC_TABLE_SPECS).toHaveLength(83)` + 1:1 Node-parity assertions for all `6` newly externalized tables).
   - **Keep `W28-R1b` (`horology-assembly-fits.ts` small material descriptors) strictly standby** — deploy ONLY if `W28-R1a + W28-R2..W28-R4` cannot clear `<= 484,500 B`.
   - **Explicitly exclude** all `10` banned tables (`L1176-1188`: `DIALECT_DESCRIPTORS`, `ALL_ASSEMBLY_MATE_KINDS_V2`, `XCAF_GEOM_TOL_CODE_TO_KIND`, `REQUIRED_KIND_SEQUENCE_KEYS`, `OPTIONAL_KIND_SEQUENCE_KEYS`, `PRESET_DIRECTIONS`, `NIHS_20_02_CLASSICAL_REFERENCE`, `LACING_PATTERN_PHYSICS`, `PRECISION_PROFILES`, `DEFAULT_POISE_AMPLITUDES_DEG`).
2. **`W28-R2` — `cad.worker.ts` Cold Handler & Wave 27 Boilerplate Compaction (`-1,800 to -3,000 B`):**
   - Factor repeated Wave 27 `mechanisms-bench` HLR/export validation, horology/machinery/CAM summary-line emitters, SVG/DXF/Markdown envelope builders, and numeric clamp/format helpers inside `packages/app/src/worker/cad.worker.ts` (`335,338 B` Br11, `68.52%` of App JS) into compact internal cold helpers (`52 -> 52` unchanged Worker RPCs, `0` protocol edits, `0` domain edits, `K-08` determinism preserved).
3. **`W28-R3` — UI Panel Helper Consolidation (`-1,300 to -2,300 B`):**
   - Consolidate repeated form-row builders, numeric input bindings, unit-label sync loops, and KPI status cards across `studio-drawer.ts`, `machinery-panel.ts`, `m3-construct-drafts.ts`, `property-manager-construct.ts`, `property-manager.ts`, `m34c-drafts.ts`, `cam-panel.ts`, `horology-panel.ts`, and related cold UI panels onto `packages/app/src/ui/panel-helpers.ts` (`0` edits to `main.ts`, `0` viewport/rAF edits, `0.0000%` drift on `01`–`30`).
4. **`W28-R4` — `HOT_RAYCAST_METHODS` (`18 -> 21`) Hardening, Cold-Only AST Refresh & Mandatory Two-Pass Catalog Refresh (`-400 to -800 B` net):**
   - In `packages/app/knowledge-pack-vite-plugin.ts:1530-1549`, expand `HOT_RAYCAST_METHODS` **`18 -> 21`** by adding `'hitTestEdge'`, `'setEdges'`, and `'setFaces'`, and update `packages/app/tests/w12-stage0-catalog-hydration.test.ts` to assert `21` methods and `0` `_B[`/`_b[`/`_K[`/`_P[`/`_i(` lookups across all `21` methods in built `index-*.js`.
   - Strictly preserve `if (role !== 'main')` (`L2006`), `PROP_ACCESS_MIN_LEN = 5` (`L1629`), and ALL `W25-R4`/`W26-R4`/`W27-R4` AST compiler-soundness & topological `d.s` proofs (`w12-stage0-catalog-hydration.test.ts:1360-1865`).
   - **Mandatory Two-Pass Catalog Refresh (`e953436` Discipline):** Run Pass 1 with `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`, invoke `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` and `chunkCopyBlocksWorker` into `shop-catalogs-v1.json`, and run Pass 2 production build (`0` rogue `chunkCopyBlocks` key, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, `shop-catalogs-v1.json <= 1,180,000 B`).
   - **Read-Only `P-11` A/B Diagnostic:** Measure `P-11` on the identical Stage 0A build under default `SJCAD_HEADED_MONITOR=smallest` (XWayland) AND `SJCAD_HEADED_MONITOR=auto` (native Wayland), logging both numbers in the Stage 0A handoff (do NOT revert PR `#222`).

## Non-Goals

- Do not add Wave 28 Horology features, `Q-01` floor/telemetry edits, `OR-14` entries, `OR-18` manual edits, or `occt-wasm` changes.
- Do not split beyond `3` `.js` assets or weaken `scripts/check-bundle-size.mjs` caps.
- Do not modify any historical Layer 2 golden PNGs (`01`–`30`).

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-13-wave-28-stage-0a.md`:

```bash
npm run verify
node scripts/check-bundle-size.mjs
npx vitest run packages/app/tests/w12-stage0-catalog-hydration.test.ts
# Independent C libbrotlienc.so.1 verification (0 B diff) & node --check on all 3 dist/assets/*.js
# Programmatic JSON & bundle check proving:
#   (a) shop-catalogs-v1.json <= 1,180,000 B raw, chunkCopyBlocksMain + chunkCopyBlocksWorker present, 0 rogue 'chunkCopyBlocks', 0 unused b, 0 dead .o/.s, 0 OOB
#   (b) 0 _B[ / _b[ / _K[ / _P[ / _i( lookups inside all 21 HOT_RAYCAST_METHODS in dist/assets/index-*.js
# Live browser perf verification confirming P-01 <= 380 ms Target (<= 410 ms Watch) AND P-11 <= 0.90 ms Target (<= 1.00 ms Watch) + read-only A/B log (SJCAD_HEADED_MONITOR=auto vs smallest)
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD -- docs/handson/goldens/  # must be empty
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H24-T1`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **`P-18`, `W28-R1a` & Two-Pass Catalog Pass:** App JS Brotli `q=11` is **`<= 484,500 B` Hard Cap** (Target `<= 482,000–484,000 B`) across strictly `3` `.js` assets (`0 B` mismatch vs C `libbrotlienc.so.1`), `occt-wasm = 4,633,543 B` (`+0 B`), `dist/sw.js <= 2,800 B`, `W15_STATIC_TABLE_SPECS === 83` (all `10` banned tables excluded), and `shop-catalogs-v1.json <= 1,180,000 B` raw with `0` rogue `chunkCopyBlocks` / `0` unused `b` / `0` dead `.o`/`.s` / `0` OOB.
2. **`P-01`, `P-11` (`21` Hot Methods), Soundness & Zero-Drift Pass:** `HOT_RAYCAST_METHODS` has `21` entries (`+ hitTestEdge, setEdges, setFaces`) with `0` `_B[`/`_b[`/`_K[`/`_P[`/`_i(` lookups in `index-*.js`, `PROP_ACCESS_MIN_LEN === 5`, `if (role !== 'main')` intact, ALL `W25-R4`/`W26-R4`/`W27-R4` AST soundness tests pass, live `P-01 <= 380 ms` Target (`<= 410 ms` Watch), live `P-11 <= 0.90 ms` Target (`<= 1.00 ms` Watch) + `auto` vs `smallest` A/B telemetry logged, `npm run verify` passes (`0` warnings), and Layer 2 `01`–`30` passes `131/131` with `0` edits to `docs/handson/goldens/`.
3. **Dual Certification Pass:** Independent `@jay` CERTIFIED PASS and `@hamilton` Brief `H24-T1` METROLOGY & CONVERSION CERTIFIED PASS recorded on the PR.
