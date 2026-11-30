# Wave 12 Phase 12B — Track D (`W12-APP-INTEGRATION`, `feat/wave-12-track-d`) — Unified Root Barrels, Realism & `OR-17` Worker/Viewport/UI Wiring, E2E & Layer 2 Script `15`

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; off-thread Worker zero-copy `Transferable`, undo/redo determinism, `mm`/`µm`/`in` unit fidelity)*
- `docs/decisions/022-wave-12-v1-1-architecture.md` *(§2 `P-18 <= 495,000 B` reserve; §3 unified barrels, `cad.worker.ts:1182` `packed.transferables` zero-copy fix, `leather-dfm-panel.ts`, `stitch-lace-renderer.ts`, `DFM-L01`/`DFM-ST-04` distinct UI labels)*
- `docs/research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md` *(§2.1 `43eafd7` app/worker/UI delta; §3.4–3.5 DFM panel, stitch/lace renderer & zero-copy transfer)*
- `docs/analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md` *(§2.3 `W12-R6` compaction; §2.4 `<= 495,000 B` hard cap; §3.4 Script `15` spec; §5 Brief `H8-T1`, `H8-T5`, `H8-T6`)*
- `docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md` *(Phase 12B allowlist & Stage Close handoff)*
- Reference UI/Worker/E2E snapshot via read-only `git show 43eafd7:<path>` for `protocol.ts`, `cad.worker.ts`, `assembly-renderer.ts`, `studio-drawer.ts`, `horology-panel.ts`, `main.ts`, and `product-realism-belt-buckle-watch.spec.ts`.

### File Ownership Boundaries
- **Prerequisite:** Phase 12A Tracks A, B, and C MUST all be merged green onto `main` before branching `feat/wave-12-track-d`.
- **Branch & Worktree:** `feat/wave-12-track-d` (branched sequentially off post-12A `main`, `workspace: "share"`).
- **Context Budget & Mandatory `12B-a` / `12B-b` Checkpoint Valve:** Target `55–65%` context; hard stop at **`70%`** with zero compaction. If context approaches `65%` after completing Sub-Phase `12B-a` (barrels + Worker/Protocol + Viewport/UI + unit tests), commit cleanly on `feat/wave-12-track-d`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-d-12ba.md`, and hand off Sub-Phase `12B-b` (Playwright E2E + Layer 2 Script `15` + `PROVED_FAIL` + atomic golden commit + final verification) cleanly to the next session!
- **Writable Allowlist (only edit/create these paths):**
  - Unified root barrels & format smoke test: `packages/leather/src/index.ts`, `packages/leather/src/patterns/index.ts`, `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/interchange/tests/smoke.test.ts`
  - App Worker/Protocol & Vite externalization plugin (`W12-R5b` leaf list): `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`
  - App Viewport/UI: `packages/app/src/viewport/{assembly-renderer,stitch-lace-renderer,viewport}.ts`, `packages/app/src/ui/{studio-drawer,horology-panel,leather-dfm-panel}.ts`, `packages/app/src/main.ts`, `packages/app/src/styles.css`
  - Optional `W12-R6` compaction ONLY if `P-18 > 495,000 B`: `packages/leather/src/patterns/{brep-3d-helpers,belt-3d-builder,buckle-3d-builder}.ts`, `packages/leather/src/stitching/{generators,mating-parity}.ts`, `packages/horology/src/horology-parts/watch-case-builder.ts`
  - Unit, E2E & Layer 2:
    - `packages/app/tests/w12-leather-knowledge.test.ts` *(new)*
    - `packages/app/e2e/product-realism-belt-buckle-watch.spec.ts` *(new)*
    - `packages/app/e2e/w12-leather-knowledge.spec.ts` *(new)*
    - `packages/app/handson/scripts/15-w12-realism-and-leather-knowledge.handson.ts` *(new — 0 `window.__*` hooks)*
    - `docs/handson/goldens/15-w12-realism-and-leather-knowledge/**` *(dedicated atomic commit ONLY after `PROVED_FAIL` + full-size PNG visual inspection!)*
    - `docs/handson/reports/<YYYY-MM-DD>-wave-12-track-d-*.md`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-d*.md`
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts` (`0.15`/`0.005` immutable!), `docs/handson/goldens/01-*`..`14-*` (**`0.0000%` untouched!**), `wasm/**`, `packages/kernel/**`, `package.json` `"version"` fields (Stage Close owns `1.0.0 -> 1.1.0`), Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`).

---

## Goal
Based on the architecture, `R15` §2–3, `A8` §2.3–2.4/§3.4/§5, and Phase 12B allowlist above, unify the Phase 12A headless barrels and wire **Product Realism (`R14b`)**, **`OR-17` Leather DFM & Stitch/Lace Knowledge**, and **Multi-Machine Leather CAM/Tajima `.dst` export** end-to-end through `cad.worker.ts`, Three.js viewport, and lean `panel-helpers.ts` UI with zero-copy `Transferable` buffers, deterministic undo/redo, Playwright E2E, and Layer 2 Script `15` — holding **`P-18 <= 495,000 B`** (`>= 5,000 B` reserve below immutable `500,000 B`, strictly **`3` `.js` assets**, `+0 B` WASM, `dist/sw.js < 5,000 B`, `0` main-thread domain imports) and passing **`H8-T1`, `H8-T5`, `H8-T6`**.

## Technical Specification

### Sub-Phase `12B-a` — Barrels, Worker Zero-Copy Wiring, Viewport & Lean UI

1. **Unified Root Barrels (`leather` & `interchange`):**
   - Export Track A (`belt-3d-builder.ts`, `buckle-3d-builder.ts`, `hide-library.ts` swatches/finishes) and Track B (`materials`, `dfm`, `stitching`, `belt-sizing-engine.ts`, `multi-layer-physics.ts`) cleanly from `packages/leather/src/patterns/index.ts` and `packages/leather/src/index.ts` with zero duplicate-export `TS2308` errors.
   - Export `leather-cam-layers.ts`, `tajima-dst-exporter.ts`, and `tonnageFactorTonsPerInchToLbfPerMm` from `packages/interchange/src/2d/index.ts` and `packages/interchange/src/index.ts` (adding `'dst'` to `InterchangeFormat` & `INTERCHANGE_PACKAGE_META.supportedFormats`, and syncing `packages/interchange/tests/smoke.test.ts`).
   - Register Track B's `OR-17` `*-catalog-data.ts` leaf modules (`material-physics-catalog-data.ts`, `leather-dfm-catalog-data.ts`, `stitching-catalog-data.ts`, `belt-sizing-catalog-data.ts`) in `packages/app/knowledge-pack-vite-plugin.ts` so Vite swaps them out of `cad.worker.js` cleanly (`-13.7–14.7 KB` Br11).

2. **Worker & Protocol Wiring (`protocol.ts`, `cad.worker.ts`, `cad-client.ts`):**
   - Port `43eafd7`'s protocol & worker extensions (`LeatherPatternRequestParams` swatch/buckle/finish, `preview3D`, `InstancedPreviewPrototypePayload` `roughness`/`metalness`, `HorologyPartKind` `'watch-case' | 'hg3-movement' | 'watch-complete'`, `prototypes`).
   - **Mandatory Zero-Copy Fix (`R15` §2.1):** Fix `43eafd7` `cad.worker.ts:1182` by pushing **`packed.transferables`** into the Worker `postMessage` transferable list on `handleBuildLeatherPattern`'s `preview3D` (as well as all watch prototypes and stitch/lace buffers) with strict `try/finally` `releaseAll()` (`P-13 = 0`).
   - Hydrate `/knowledge/leather-knowledge-v1.json` once in `cad.worker.ts` (from SW-cached offline `/knowledge/leather-knowledge-v1.json`) and import **only** the specific tree-shakeable symbols needed from `@sjcad/leather` and `@sjcad/interchange` (never `import *`).
   - Wire RPC handlers for: (a) multi-layer stack physics + belt sizing + unified 19-rule DFM evaluation (`DFM-L01..L12` + `DFM-ST-01..07`), (b) 3D Darboux stitch instance matrices (`Float32Array`) + swept lace ribbon buffers (`Float32Array`/`Uint32Array`) returned via zero-copy `Transferable`, and (c) multi-machine leather CAM export (`SVG`/`DXF`/`Clicker Die` bridged via `tonnageFactorTonsPerInchToLbfPerMm` / `Tajima .dst`) enforcing hard `DFM-L04` zero-byte laser refusal + chrome-tan HEPA advisory.
   - Route all swatch, buckle finish, stack, and stitch/lace parameter mutations through `DocumentSession` undo/redo commands so `Ctrl+Z` / `Ctrl+Y` deterministically restores 2D patterns, 3D meshes, and DFM results.

3. **3D Viewport & Lean Shop UI (`assembly-renderer.ts`, `stitch-lace-renderer.ts`, `studio-drawer.ts`, `horology-panel.ts`, `leather-dfm-panel.ts`, `main.ts`):**
   - **Single-Side Worker Guard:** Keep **`0` runtime imports** of `@sjcad/{interchange,leather,horology,assembly,cam}` on the main UI thread (`boundaries.test.ts` enforced).
   - **`assembly-renderer.ts`:** Apply per-prototype `roughness`/`metalness` on existing `THREE.MeshStandardMaterial` (`+0` shader chunks).
   - **`stitch-lace-renderer.ts` (`<= 1.5 KB` Br11):** Render slanted saddle/lock stitches via **1 `THREE.InstancedMesh` draw call** (`roughness: 0.55, metalness: 0.0`) and braided edge lacing (including 316L stainless steel `roughness: 0.20, metalness: 0.92`) via **1 merged `BufferGeometry` draw call**, calling `.dispose()` cleanly on every update/teardown (`0` WebGL errors, `P-10 >= 30 FPS`, `P-17 = 0`).
   - **`studio-drawer.ts` & `horology-panel.ts`:** Add belt leather swatch, buckle style, and hardware finish selectors, plus clean shop-language watch options (`'Watch Case (Ø40mm)'`, `'Full 17-Jewel Movement'`, `'Complete Mechanical Watch'` — **zero `M*` milestone jargon**).
   - **`leather-dfm-panel.ts` (`<= 2.5 KB` Br11):** Build strictly with `panel-helpers.ts` + lazy offline `fetch('/knowledge/leather-knowledge-v1.json')` on panel open for rich remediation cards. Display: (a) Multi-Layer Stack (`Face / Core / Liner`), (b) Belt Sizing Datum (`D1`–`D4`) & `mm`/`µm`/`in` conversion without `25.4` rounding drift, (c) Unified 19-Rule DFM Inspector with distinct unambiguous labels (**`DFM-L01`: "Steel-Core Nominal Centerline Clearance (`>= 2.0 mm`)"** vs **`DFM-ST-04`: "Steel-Core 2D Hole-Edge Envelope (`>= 3.0 mm`)"**), `DFM-L04` CO₂ laser hard-block banner, and (d) Stitch/Lace BOM + Cobra Class 4 Setup + LightBurn/Clicker/Tajima `.dst` export buttons.
   - Add `packages/app/tests/w12-leather-knowledge.test.ts` verifying UI unit/datum parity, distinct `DFM-L01`/`DFM-ST-04` labels, `DFM-L04` laser lock state, and renderer GPU disposal.

4. **Bundle Headroom Gate (`P-18 <= 495,000 B`):**
   - Run `node scripts/check-bundle-size.mjs` immediately after `12B-a` compiles. If App JS exceeds **`495,000 B`**, apply `W12-R6` shared helper compaction in the allowlisted builders/stitching modules before proceeding — never exceed `495,000 B` (`>= 5,000 B` reserve below `500,000 B`) and never add a 4th `.js` asset.

*(**70% Context Checkpoint Valve:** If context reaches `65–70%` here, commit clean `12B-a`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-d-12ba.md`, and exit cleanly for `12B-b`.)*

### Sub-Phase `12B-b` — Playwright E2E & Layer 2 Script `15` (`PROVED_FAIL` + Atomic Golden Commit)

5. **Playwright E2E (`product-realism-belt-buckle-watch.spec.ts`, `w12-leather-knowledge.spec.ts`):**
   - Verify sculpted 3D belt + cast buckle + watch case + 17-jewel movement previews render cleanly (`0` console/page/WebGL errors, non-empty canvas), undo/redo restores state deterministically, `DFM-L04` blocks CO₂ laser export on Kydex/PVC stacks (`0` bytes downloaded), and `/knowledge/leather-knowledge-v1.json` hydrates offline (`offline: true`).

6. **Layer 2 Hands-On Script `15` (`packages/app/handson/scripts/15-w12-realism-and-leather-knowledge.handson.ts`):**
   - Real pointer clicks and keyboard input ONLY (**`0` `window.__*` hooks**), covering `5` steps: (1) Sculpted 3D buckled-loop belt + cast buckle, (2) Sculpted `Ø40 mm` watch case + 17-jewel movement showcase, (3) Multi-layer stack + `DFM-L04` CO₂ laser toxic-fume hard-block banner on Kydex/PVC, (4) 3D Darboux stitch/lace preview + `DFM-ST-04` steel-core collision badge, and (5) `1:1` LightBurn/Clicker/Tajima `.dst` export readiness panel.
   - Execute mandatory `--prove-failure` negative control (`PROVED_FAIL` on all Script `15` steps), inspect every full-size Script `15` PNG visually, commit Script `15` baselines in a **dedicated atomic commit** (leaving `docs/handson/goldens/01-*`..`14-*` **`0.0000%` untouched**), and run full `01`–`15` regression verifying `15/15` scripts PASS (`maxDiff <= 0.005`, `0` errors).

## Non-Goals
- Do not edit `packages/kernel/**`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `docs/handson/goldens/01-*`..`14-*`, `"version"` fields (`1.0.0 -> 1.1.0` belongs to Stage Close), or Coordinator-Only docs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-d.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H8` `H8-T1`, `H8-T5`, `H8-T6` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` (all Vitest + `product-realism-belt-buckle-watch.spec.ts` + `w12-leather-knowledge.spec.ts` E2E), `npm run test:coverage`, and Layer 2 `01`–`15` (`15/15` scripts PASS, `01`–`14` `0.0000%` untouched, Script `15` `PROVED_FAIL` verified) all pass; `check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS **`<= 495,000 B`** (`>= 5,000 B` reserve), `4,620,162 B` WASM, and `dist/sw.js < 5,000 B`; certified by **both `@jay` and `@hamilton` (`H8-T1`, `H8-T5`, `H8-T6`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `cad.worker.ts` pushes `packed.transferables` on belt `preview3D` and stitch/lace payloads (`P-13 = 0`), `boundaries.test.ts` confirms `0` main-thread imports of `@sjcad/{interchange,leather,horology,assembly,cam}`, `stitch-lace-renderer.ts` disposes GPU geometry cleanly (`0` WebGL errors, `P-17 = 0`), and `0` `M*` internal labels appear in shop UI.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Live E2E & unit tests prove `DFM-L04` refuses CO₂ laser export (`0` bytes emitted) on Kydex/PVC stacks, `DFM-L01` (`2.0 mm`) and `DFM-ST-04` (`3.0 mm`) render distinct unweakened labels, offline `offline: true` loads `/knowledge/leather-knowledge-v1.json` cleanly, and `Ctrl+Z` / `Ctrl+Y` deterministically restores realism/DFM state.
