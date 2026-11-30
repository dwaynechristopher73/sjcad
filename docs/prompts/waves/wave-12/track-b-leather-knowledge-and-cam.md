# Wave 12 Phase 12A — Track B (`W12-LEATHER-KNOWLEDGE-AND-CAM`, `feat/wave-12-track-b`) — `OR-17` 14-Volume Knowledge Base, Externalized `@sjcad/leather` Engines, Multi-Machine Leather CAM/DST & `16`-Shard StrykerJS

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; Tier-1 1:1 mm interchange & `leather` precision invariants)*
- `docs/decisions/022-wave-12-v1-1-architecture.md` *(§3 `W12-R5b` externalized JSON catalog, zero-circular-dep `@sjcad/interchange` CAM/DST, clicker tonnage unit bridge, `DFM-L01`/`DFM-ST-04` harmonization, `DFM-L04` zero-byte laser refusal, `Q-01` `13 -> 16` shard expansion)*
- `docs/research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md` *(§3.1–3.4 forensic audit of `3386a30`, 8-layer leather CAM spec, Tajima `.dst` binary format, clicker tonnage conversion)*
- `docs/analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md` *(§2.3 `W12-R5b` & `W12-R6b` exact byte savings; §3.1 `13 -> 16` StrykerJS shard table & `>= 50%` per-file floor; §4 shop hardware safety audit; §5 Brief `H8-T1`, `H8-T3`, `H8-T4`, `H8-T5`)*
- `docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md` *(Phase 12A Disjoint File Ownership `A ∩ B = A ∩ C = B ∩ C = ∅`)*
- Source snapshots to port cleanly via read-only `git show b8b171f:<path>` (14-volume `docs/knowledge/**` & `OR-17`) and `git show 3386a30:<path>` (8 `@sjcad/leather` modules & 8 test suites) — **never merge `38647de` directly** (it carries a superseded draft `ADR 022`, draft manifest, `INBOX.md`, and root barrel edits).

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-12-track-b` (branched off post-Stage-0 `main` concurrently with Track A and Track C, `workspace: "share"`).
- **Context Budget:** Target `55–65%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-b.md`).
- **Writable Allowlist (only edit/create these paths):**
  - `docs/knowledge/**` *(17 files ported verbatim from `b8b171f`)*
  - `docs/architecture/OWNER-INPUTS.md` *(append `OR-17` only — preserve `OR-01`..`OR-16` untouched)*
  - `packages/leather/src/materials/{index,material-physics,material-physics-catalog-data}.ts` *(new)*
  - `packages/leather/src/dfm/{index,leather-dfm,leather-dfm-catalog-data}.ts` *(new)*
  - `packages/leather/src/stitching/{index,catalog,stitching-catalog-data,generators,mating-parity,stitch-lace-dfm}.ts` *(new)*
  - `packages/leather/src/patterns/{belt-sizing-engine,belt-sizing-catalog-data,multi-layer-physics}.ts` *(new)*
  - `packages/leather/tests/materials/material-physics.test.ts` *(new)*
  - `packages/leather/tests/dfm/leather-dfm.test.ts` *(new)*
  - `packages/leather/tests/stitching/{catalog,generators,mating-parity,stitch-lace-dfm}.test.ts` *(new)*
  - `packages/leather/tests/patterns/{belt-sizing-engine,multi-layer-physics}.test.ts` *(new)*
  - `packages/app/public/knowledge/leather-knowledge-v1.json` *(new — ONLY Track B touches this file!)*
  - `packages/interchange/src/2d/leather-cam-layers.ts` *(new)*
  - `packages/interchange/src/2d/tajima-dst-exporter.ts` *(new)*
  - `packages/interchange/src/2d/clicker-die.ts` *(export exact `tonnageFactorTonsPerInchToLbfPerMm` unit bridge helper only)*
  - `packages/interchange/tests/leather-cam-layers.test.ts` *(new — covers 8-layer CAM, `DFM-L04` refusal, tonnage bridge & Tajima `.dst` round-trip; optional `packages/interchange/tests/tajima-dst-exporter.test.ts`)*
  - `packages/interchange/vitest.stryker.config.ts` *(append new pure-TS CAM test file(s) to explicit `include` array so new CAM mutants are covered by StrykerJS)*
  - `packages/leather/stryker.config.json` & `packages/interchange/stryker.config.json`
  - `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs` & `packages/kernel/tests/w11-group-q-tools.test.ts` *(`13 -> 16` shard expansion & `61 -> 71` pure-module count)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-b.md`
- **Read-Only Reference:** `packages/interchange/src/2d/{export-2d-ir,svg-exporter,dxf-exporter,clipper2-polygon-kernel}.ts`, `packages/leather/src/{stitch-line,nesting/geometry-2d}.ts`, `packages/app/knowledge-pack-vite-plugin.ts`.
- **Strictly Forbidden:** `packages/leather/src/index.ts`, `packages/leather/src/patterns/index.ts`, `packages/leather/vitest.stryker.config.ts`, `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/leather/src/hide-library.ts`, `packages/leather/src/patterns/{brep-3d-helpers,belt-3d-builder,buckle-3d-builder}.ts`, `packages/horology/**`, all `packages/kernel/**` EXCEPT `packages/kernel/tests/w11-group-q-tools.test.ts`, `packages/app/src/**`, `packages/app/public/knowledge/shop-catalogs-v1.json`, `docs/architecture/NORTH-STAR.md`, Coordinator-Only files.

---

## Goal
Based on the architecture, `R15` §3, `A8` §2.3/§3.1/§4/§5, and disjoint allowlist above, deliver the complete headless `OR-17` Leathercraft & Stitch/Lace Knowledge Engine (14-volume `docs/knowledge/**`, 8 pure-TS `@sjcad/leather` modules refactored with `W12-R5b` externalized JSON catalog `packages/app/public/knowledge/leather-knowledge-v1.json`), zero-circular-dependency `@sjcad/interchange` multi-machine Leather CAM + Tajima `.dst` exporters + clicker tonnage unit bridge, and `13 -> 16` StrykerJS shard expansion (`>= 50%` per-file kill rate protecting `@sjcad/leather`'s `36%` floor), holding **`P-18 <= 470,000 B`** (`+0 B` app JS, `dist/sw.js <= 3,400 B`, `+0 B` WASM) and passing **`H8-T1`, `H8-T3`, `H8-T4`, `H8-T5`**.

## Technical Specification

1. **14-Volume Knowledge Base & `OR-17`:**
   - Port all `17` files under `docs/knowledge/**` verbatim from `b8b171f`.
   - Append `OR-17` cleanly to `docs/architecture/OWNER-INPUTS.md` (preserving `OR-01`..`OR-16`).

2. **8 Headless `@sjcad/leather` Modules + `W12-R5b` JSON Catalog Externalization (`H8-T3`, `H8-T4`):**
   - Port the 8 modules and 8 test suites from `3386a30` (`materials/material-physics.ts`, `dfm/leather-dfm.ts`, `patterns/{belt-sizing-engine,multi-layer-physics}.ts`, `stitching/{catalog,generators,mating-parity,stitch-lace-dfm}.ts`) with **zero DOM, Three.js, `fetch`, or `occt-wasm` imports**.
   - **Apply `W12-R5b` (`A8` §2.3):** Extract verbose prose/descriptions, catalog lookup tables (`LEATHER_PHYSICS_CATALOG`, `TECHNICAL_CORE_AND_LINER_CATALOG`, `THREAD_CATALOG`, `LACE_CATALOG`, `NEEDLE_POINT_CATALOG`, `BELT_SPECIALTY_PRESETS` & global size conversion lookup tables), and `DFM-L01..L12` / `DFM-ST-01..07` rich remediation strings into **`packages/app/public/knowledge/leather-knowledge-v1.json`** (cutting wired `cad.worker` incremental footprint from `+34,090 B` down to `<= +20,400 B`, and applying `W12-R6b` helper reuse onto `geometry-2d.ts` / `stitch-line.ts` to reach `<= +17,500 B`).
   - Keep **100%** of physics formulas, tolerances, numeric constants, and DFM decision predicates in compiled TypeScript. Place declarative catalog data into dedicated `*-catalog-data.ts` leaf modules (`material-physics-catalog-data.ts`, `leather-dfm-catalog-data.ts`, `stitching-catalog-data.ts`, `belt-sizing-catalog-data.ts`) imported directly and synchronously by Node Vitest (**zero `node:fs`, zero `fetch`, zero `packages/app` imports in `packages/leather/src/`**), plus an explicit `hydrateLeatherKnowledgeCatalog(data)` hook so Phase 12B's Vite plugin swaps those leaves out of `cad.worker.js` and hydrates once from SW-cached `/knowledge/leather-knowledge-v1.json`.
   - Preserve exact analytic parity `<= 1e-9 mm` (neutral-axis $\Delta L_{\text{thick}}$, dissimilar-modulus $k_{\text{eff}}$, curved-lamination $\Delta L$, *bombé* $\Delta W$, drop-in negative ease, `D1`–`D4` conversions with exact `25.4 mm/in`, all `7` thread sizing converters), exact integer mating-seam parity `N_A === N_B`, exact `gcd(L, B) === 1` Turk's Head invariant, Darboux sweep continuity `<= 1e-6`, and all `19` DFM rules (`DFM-L01..L12` unweakened `>= 2.0 mm` nominal centerline; `DFM-ST-01..07` unweakened `>= 3.0 mm` 2D hole-edge envelope).
   - Verify 1:1 ID coverage between `packages/app/public/knowledge/leather-knowledge-v1.json` and `@sjcad/leather` across all `13` `LEATHER_PHYSICS_CATALOG` IDs (including the `6` target IDs referenced by Track A's `17` `hide-library.ts` swatches: `'horween-veg-retan-full-grain'`, `'shell-cordovan-fg'`, `'wickett-and-craig-veg-tan-bridle'`, `'oak-bark-bridle-fg'`, `'box-calf-chrome-fg'`, `'buttero-veg-tan-fg'`).
   - Do **not** edit `packages/leather/src/index.ts` or `packages/leather/src/patterns/index.ts` (Phase 12B Track D exports both Track A + Track B cleanly); Track B's tests import directly from module paths (`../../src/{materials,dfm,patterns,stitching}/...`).

3. **Zero-Circular-Dependency `@sjcad/interchange` Multi-Machine Leather CAM & Tajima `.DST` (`H8-T5`):**
   - **Critical Dependency Boundary:** `@sjcad/leather` depends on `@sjcad/interchange`; therefore **`@sjcad/interchange` MUST NEVER import `@sjcad/leather`**. Define pure structural input types in `packages/interchange/src/2d/leather-cam-layers.ts` (ply IDs, `laserCutSafe`, `tannage`, `tonnageFactorTonsPerInch`, contours/annotations).
   - **`packages/interchange/src/2d/clicker-die.ts`:** Export canonical `tonnageFactorTonsPerInchToLbfPerMm(tonnageFactorTonsPerInch: number): number` computing **`(tonnageFactorTonsPerInch * 2000) / 25.4`** (exact `25.4 mm/in`, `2000 lbf/short-ton`), preserving `'unknown_factor'` when omitted.
   - **`packages/interchange/src/2d/leather-cam-layers.ts`:**
     - Map all `8` multi-ply leather production layers (`cut`, `overcut`, `stitch`, `skive`, `crease`, `core-placement`, `dry-hinge`, `hardware-backer`) cleanly onto `Export2DDocument` (`1:1` mm `SVG` `viewBox` & `DXF` `$INSUNITS = 4`, `0` duplicate vectors, measured kerf `K = (H - P) / 2`, `0`-kerf closed `R12/AC1015` clicker die).
     - Enforce **Hard `DFM-L04` CO₂ Laser Safety Interlock:** When `targetProcess === 'co2-laser'` and ANY ply has `laserCutSafe === false` (PVC, Kydex, FKM, Gore-Tex ePTFE, Neoprene, G10/FR4, Poron XRD, spring steel), **refuse export (`ok: false, payload: null`, strictly `0` SVG/DXF bytes emitted)** and identify the blocked ply IDs.
     - When `targetProcess === 'co2-laser'` and any ply has `tannage === 'chrome-tan'`, permit export **only** with an explicit mandatory HEPA + activated-carbon fume extraction advisory.
   - **`packages/interchange/src/2d/tajima-dst-exporter.ts`:**
     - Emit valid binary Tajima `.dst` (`Uint8Array`): exact `512`-byte ASCII header (`LA:`, `ST:`, `CO:`, `+X:`, `-X:`, `+Y:`, `-Y:`, `AX:`, `AY:`, `MX:`, `MY:`, `PD:******`, `0x1A` + `0x20` padding), `3`-byte balanced-ternary `0.1 mm` stitch records (`±121` units = `±12.1 mm` max single step), automatic multi-jump splitting (`0x83`) for moves `> 12.1 mm`, `3`-stitch start/end back-tacks, **residual quantization error diffusion** ensuring `<= 0.10 mm` per-stitch AND `<= 0.10 mm` total cumulative drift, exact EOF `0x00 0x00 0xF3`, plus optional CNC Delrin/Acrylic clamp-jig DXF (`±6.0 mm` channel via existing `createClipper2PolygonKernel()`).
     - Co-locate pure `parseTajimaDst(bytes)` round-trip verifier reconstructing exact `(x, y)` mm needle drops.
   - Do **not** edit `packages/interchange/src/index.ts` or `packages/interchange/src/2d/index.ts` (Phase 12B Track D owns root barrels); `packages/interchange/tests/leather-cam-layers.test.ts` imports directly from `../src/2d/{leather-cam-layers,tajima-dst-exporter,clicker-die}.js`.

4. **`Q-01` StrykerJS `13 -> 16` Shard Expansion & `>= 50%` Per-File Kill Rate (`A8` §3.1):**
   - Update `packages/leather/stryker.config.json` (adding all `8` new pure-TS `OR-17` logic modules — keeping `*-catalog-data.ts`, `belt-3d-builder.ts`, and `buckle-3d-builder.ts` excluded) and `packages/interchange/stryker.config.json` (adding `src/2d/leather-cam-layers.ts` and `src/2d/tajima-dst-exporter.ts`).
   - Append `tests/leather-cam-layers.test.ts` (and `tests/tajima-dst-exporter.test.ts` if created) to `packages/interchange/vitest.stryker.config.ts`'s explicit `include` array so StrykerJS executes them against the new CAM mutants (preventing `0%` `NoCoverage` collapse).
   - Expand `.github/workflows/mutation.yml` and `scripts/run-mutation-summary.mjs` from `13 -> 16` shards by splitting `@sjcad/leather` into `6` shards: existing `leather-patterns`, `leather-unroll-nest`, `leather-unroll`, plus new **`leather-knowledge-core`**, **`leather-stitching-catalog`**, and **`leather-stitching-engines`** (`A8` §3.1 exact globs), adding `src/2d/leather-cam-layers.ts,src/2d/tajima-dst-exporter.ts` to `interchange-2d`, and updating `packages/kernel/tests/w11-group-q-tools.test.ts` (`totalPureModules: 61 -> 71` & `16` shards).
   - Strengthen boundary & negative-control assertions in the 8 `@sjcad/leather` test suites and `leather-cam-layers.test.ts` so every new `OR-17` file achieves **`>= 50%` per-file mutation kill rate** (protecting `@sjcad/leather`'s `36%` `thresholds.break` floor without ever weakening any break threshold).

## Non-Goals
- Do not edit `packages/leather/src/{index,patterns/index,hide-library}.ts`, `packages/leather/vitest.stryker.config.ts`, `packages/interchange/src/{index,2d/index}.ts`, `packages/app/src/**`, `packages/horology/**`, or any file in `packages/kernel/**` except `packages/kernel/tests/w11-group-q-tools.test.ts`.
- Do not wire UI panels, Worker RPCs, or 3D viewport renderers (Phase 12B Track D).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Run a targeted local Stryker check on the 3 new `@sjcad/leather` shards (`leather-knowledge-core`, `leather-stitching-catalog`, `leather-stitching-engines`) confirming `0` runtime errors and **`>= 50%` per-file kill rate** across the new `OR-17` files. Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-b.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H8` `H8-T1`, `H8-T3`, `H8-T4`, `H8-T5` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** All `8` `@sjcad/leather` suites + `leather-cam-layers.test.ts` pass (`<= 1e-9 mm` physics/sizing/thread parity, `N_A === N_B`, `gcd(L,B) === 1`, clicker tonnage bridge `<= 1e-9 tons` parity, Tajima `.dst` `512 B` header + `0x00 0x00 0xF3` EOF + `<= 0.10 mm` per-stitch & cumulative round-trip drift), `npm run verify` & `npm run test:coverage` (`@sjcad/leather >= 89%`, `@sjcad/interchange >= 90%`) pass, `16`-shard `mutation.yml` + `run-mutation-summary.mjs` pass (`>= 50%` per-file kill rate on new `OR-17` modules), and `P-18 <= 470,000 B` (`+0 B` app JS, `dist/sw.js <= 3,400 B`, `+0 B` WASM); certified by **both `@jay` and `@hamilton` (`H8-T1`, `H8-T3..T5`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = B ∩ C = ∅`), root barrels (`leather/src/{index,patterns/index}.ts`, `interchange/src/{index,2d/index}.ts`) have `0` diffs, `boundaries.test.ts` confirms zero DOM/Three/fetch imports and zero `@sjcad/interchange -> @sjcad/leather` circular imports, and `leather-knowledge-v1.json` passes 1:1 ID parity.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Negative-control tests prove CO₂ laser export on every banned material (`PVC`, `Kydex`, `FKM`, `ePTFE`, `Neoprene`, `G10`, `Poron`, spring steel) returns `ok: false, payload: null` (`0` bytes emitted), chrome-tan CO₂ export attaches mandatory HEPA/carbon advisory, `DFM-L01` (`1.99 mm`) & `DFM-ST-04` (`2.99 mm`) & `DFM-ST-02` (S-twist) & `DFM-ST-05` (`316L` kink/round hole) hard-error, and `> 12.1 mm` Tajima hops split cleanly into multi-jump `0x83` records.
