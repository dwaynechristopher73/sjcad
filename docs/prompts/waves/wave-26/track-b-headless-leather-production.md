# Wave 26 Phase 26A — Track B (`W26-HEADLESS-LEATHER-PRODUCTION`, `feat/wave-26-track-b`) — Headless Option A Leathercraft Contoured Frustum & Graded Belt/Strap Production, Fastener Stackup, Edge-Lacing / Spiral-Disc CAM (`EQ-LEATH-014`) & Tannery Hide-Region Yield (`ft²`) / Interlock Packing / Zero-Fabrication BOM (`EQ-LEATH-015`, `Trap L5`–`L10`, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 26A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 038](../../../decisions/038-wave-26-v1-15-architecture.md) §3 · [R29](../../../research/R29-wave-26-v1-15-scope.md) §3.2–§3.3, §4.1–§4.2, §5 · [A22](../../../analysis/A22-wave-26-p18-headroom-and-v1-15-metrology.md) §4 & Brief `H22-T3` / `H22-T4` · [WAVE-26-MANIFEST.md](./WAVE-26-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`leather`** (`5e-2 mm` B-Rep / `1e-4 mm` solver; canonical IEEE-754 `mm` Z-up; `100%` pure TypeScript, `0` OCCT WASM imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18`, Zero-`TS2308` & Zero-Stryker-Config-Churn Isolation:**
  - `packages/leather/src/index.ts` is owned exclusively by Track C -> Track B exports ONLY from `packages/leather/src/production/index.ts` -> **strictly `+0 B` App JS** in Track B!
  - `packages/leather/vitest.stryker.config.ts:12` ALREADY uses `include: ['tests/**/*.test.ts']`, automatically discovering `tests/production/*.test.ts` with **`0` config edits**!
  - Import `MM2_PER_SQ_FT`, `computePatternCuttingRuleMm`, and `evaluateMultiPlyClickerTonnage` directly from `../patterns/specialty-cutlist.js` (`0` duplication, `0` `TS2308` barrel collisions across all `41` symbols).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w26-track-b` on `feat/wave-26-track-b` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 6 files ONLY):**
  1. `packages/leather/src/production/contoured-grading-and-lacing.ts` *(`[NEW]`, `<= 620 LOC`)*
  2. `packages/leather/src/production/hide-yield-and-shop-costing.ts` *(`[NEW]`, `<= 460 LOC`)*
  3. `packages/leather/src/production/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  4. `packages/leather/tests/production/contoured-grading-and-lacing.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  5. `packages/leather/tests/production/hide-yield-and-shop-costing.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `docs/handoffs/sessions/<YYYY-MM-DD>-wave-26-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/leather/src/index.ts` *(Track C ONLY!)*, `packages/leather/stryker.config.json` *(Track C ONLY!)*, `packages/leather/vitest.stryker.config.ts` *(`0` edits needed!)*, `packages/leather/src/{patterns,stitching,nesting,unroll,dfm,materials}/**`, `packages/horology/**`, `packages/cam/**`, `packages/kernel/**`, `scripts/**`, `.github/workflows/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Based on the context above, deliver the complete, pure-TS headless Option A Leathercraft Production engine (`contoured-grading-and-lacing.ts` `EQ-LEATH-014` + `hide-yield-and-shop-costing.ts` `EQ-LEATH-015`) satisfying every physical metrology trap (`Trap L5`–`Trap L10`) plus all `3` Hamilton IEEE-754 reconciliations (`A22` §4.1), `>= 92%` V8 line coverage, `>= 75%` local Stryker mutation kill rate with `0` `RuntimeError`s on both modules, `K-08 3×` byte-identical output determinism, `P-13 = 0`, and `+0 B` App JS.

## Technical Specification

Follow the exact exported types, constants, functions, and mathematical definitions in `R29` §3.2–§3.3 & §4.1–§4.2, incorporating ALL `3` binding Hamilton precision reconciliations from `A22` §4.1:

1. **Module 1 — `packages/leather/src/production/contoured-grading-and-lacing.ts` (`<= 620 LOC`, `EQ-LEATH-014`, `Trap L5`–`Trap L7`):**
   - Export `LeatherProductionErrorCode`, `LeatherProductionError extends RangeError`, `ProductionSourceTag`, `LeatherFastenerKind`, `LeatherFastenerSpec`, `STANDARD_CHICAGO_POST_LENGTHS_MM`, `STANDARD_RIVET_POST_LENGTHS_MM`, `LEATHER_FASTENER_CATALOG` (`5` fasteners, all tagged `sourceTag: 'reference-default'` with `TODO-OWNER` citation notes), `ContouredBeltPatternInput`, `ContouredBeltPatternResult`, `FastenerStackupInput`, `FastenerStackupResult`, `LacingSpiralDiscInput`, `LacingSpiralDiscResult`, `GradedBeltSizeRunInput`, `GradedBeltSizeEntry`, `GradedBeltSizeRunResult`, `LeatherProductionMode`, `LeatherProductionWorkbenchInput`, `LeatherProductionWorkbenchResult`, `buildContouredBeltPattern()`, `evaluateHardwareFastenerStackup()`, `buildLacingAndSpiralDiscPatterns()`, `buildGradedBeltSizeRun()`, and `buildLeatherProductionWorkbench()`.
   - **Physics, `Trap L5`–`L7` & Hamilton Reconciliation #1:**
     - **Contoured Frustum Belt (`Trap L5`):** Compose `computeContouredBeltArc()` + `computeBeltBlankLayout()` (`../patterns/belt-sizing-engine.js`) to emit cut-ready concentric-arc `LeatherPattern2D` blanks with independent inner/outer stitch-arc hole generation proving `Delta L_stitch = phi * (W - 2m)` (`US 36`, `10°`, `L = 1,104.9 mm`, `W = 38.1 mm`, `m = 3.5 mm` -> `R_c = 838.081239 mm`, `camber = 175.584653 mm`, `C_span = 1,049.938208 mm`, `H_AABB = 209.693528 mm`, `Delta L_stitch = 41.001264 mm <= 1e-6 mm`), throw `LeatherProductionError('INVALID_CONTOURED_BELT_PARAMS')` on frustum collapse (`R_in < 1.5 W`) or `alpha not in [2°, 25°]`, and flag `> 1016 mm` (`OR-10`) laser pass-through tiling.
     - **Binding Hamilton Reconciliation #1 (`phi > pi` Piecewise AABB Guard):** Implement exact piecewise AABB bounds:
       - `chordSpanMm = phi <= Math.PI ? 2 * R_out * Math.sin(phi / 2) : 2 * R_out`
       - `aabbHeightMm = phi <= Math.PI ? R_out - R_in * Math.cos(phi / 2) : R_out * (1 - Math.cos(phi / 2))`
       Prove in tests that `US 26` (`S = 660.4 mm`, `L = 850.9 mm`, `W = 38.1 mm`) at `alpha = 25°` (`phi = 3.421366 rad = 196.0299° > pi`) yields `chordSpanMm = 2 * R_out = 535.5036 mm` and `aabbHeightMm = 305.0847 mm` (preventing `-5.23 mm`/`-5.31 mm` understatement!).
     - **Hardware Fastener Stackup & Tear-Out (`Trap L6`):** Compute `T_comp = T_raw * (1 - c_comp)` and `T_base = T_comp + burrThicknessMm` across all `5` commercial fasteners (`T_raw = 6.40 mm`, `c_comp = 0.10` -> `T_comp = 5.76 mm`: Chicago `3/16"` PASS vs `1/4"` `bottomed-out`; double-cap `5/16"` PASS vs `1/4"` `insufficient-clinch` vs `3/8"` `post-buckling-bend`; `#9` copper `1.2 mm` burr + `3/8"` PASS; Line 20/24 `exceeds-max-stack`), evaluate tear-out (`r_edge = e_end / d_shank >= minEdgeDistanceRatio`, `A_shear = 2*(e_end - d/2)*T_eff`, `A_net = (W - n_across*d)*T_eff`, `F_shear = 1,152.0 N` at `12 mm` / `4.8 mm` / `4 mm` / `15 MPa`), and compose `computeHardwareBackerPatch()` (`../patterns/multi-layer-physics.js`) when thin-face reinforcement is triggered.
     - **2-Yard Rule & Kerf-Compensated Archimedean Spiral Lace Disc (`Trap L7`):** Compose `generateLacingPath()` (`../stitching/generators.js`) + `computeSpiralLaceDiscRadius()` (`../stitching/stitch-lace-dfm.js:693`), enforce `L_max = 1,828.8 mm` (`3,200 mm -> 2 strands / 1 splice / L_gross = 3,360.0 mm`), pass `p_spiral = w_lace + w_kerf` (`R_disc(0) = 61.609495 mm` vs CO₂ `0.14 mm` kerf `R_disc(0.14) = 62.812919 mm <= 1e-6 mm`), and verify polygonal spiral arc length matches `L_gross <= 0.5%`.
     - **Commercial Size-Run Grader:** Support `US 26–60 in` and `EU 70–130 cm` (`straight` & `contoured`), tagging every entry with cut length, `> 1016 mm` tiling, fastener audit, and cutting-rule length.
2. **Module 2 — `packages/leather/src/production/hide-yield-and-shop-costing.ts` (`<= 460 LOC`, `EQ-LEATH-015`, `Trap L8`–`Trap L10`):**
   - Import `MM2_PER_SQ_FT`, `computePatternCuttingRuleMm`, and `evaluateMultiPlyClickerTonnage` directly from `../patterns/specialty-cutlist.js` (`0` duplication, `0` `TS2308`).
   - Export `HideCutRegionId`, `HideCutRegionSpec`, `HIDE_CUT_REGION_CATALOG` (`double-bend`, `single-bend`, `double-shoulder`, `culatta`, `full-side`, all `sourceTag: 'reference-default'`), `HideStripYieldInput`, `HideStripLanePlacement`, `HideStripYieldResult`, `LeatherProductionBomInput`, `LeatherProductionBomLine`, `LeatherProductionBomReport`, `mm2ToSqFt()`, `sqFtToMm2()`, `getHideCutRegion()`, `planHideStripYield()`, `buildLeatherProductionBom()`, `renderLeatherProductionMarkdown()`, and `serializeLeatherProductionJson()`.
   - **Physics, `Trap L8`–`L10` & Hamilton Reconciliations #2 & #3:**
     - **Exact `ft²` Identity & Belly Exclusion (`Trap L8` + Reconciliations #2 & #3):** Use exact `MM2_PER_SQ_FT = 92,903.04 mm²/ft²` (`<= 1e-12` round-trip; `Double Bend = 18.164099 ft²`, `Full Side = 24.864633 ft²`). In tests, state both directions of `100,000 mm²` error accurately (`+7.639%` `mm²/ft²` overstatement -> `-7.097%` `ft²` under-order) and prove `full-side` `220 mm` belly exclusion (`W_usable = 820 mm`, `220/820 = 26.83%` unexcluded width inflation) prevents exactly **`5`** stretchy belly rows on `38.1 mm` belts (`24 -> 19` at `42.1 mm` pitch) and **`7`** rows on `25.4 mm` dress straps (`35 -> 28` at `29.4 mm` pitch).
     - **Concentric-Arc Interlock Packing (`Trap L9`):** Implement deterministic backbone FFD strip packing for straight runs AND concentric-arc interlock packing for contoured runs (`Double Bend` `W_usable = 1,150 mm` + `US 36` `10°` `W = 38.1 mm`, `H_AABB = 209.693528 mm`, `g = 4.0 mm` -> `naiveAabbStripsPerHide = 5` vs `stripsPerHideCapacity = 23`, `interlockCapacityGainRatio = 4.600000× <= 1e-6`), flagging any strap exceeding `usableLengthMm` in `unplaceableSizes` (never silently clipping!) plus offcut spiral lace-disc recovery count.
     - **Zero-Fabrication Shop BOM & Safety (`Trap L10`):** Omitted/`null` `hidePricePerSqFtUsd` -> `costStatus: 'unpriced_todo_owner'`, `totalMaterialCostUsd: null`, `unitMaterialCostUsd: null` (`0` fabricated USD defaults!); omitted/`null` `tonnageFactorTonsPerInch` -> `tonnageStatus: 'unknown_factor'`, `requiredTonnageTons: null` via `evaluateMultiPlyClickerTonnage()`; preserve `DFM-L04` toxic-ply CO₂ laser interlock.
     - **`K-08 3×` Determinism:** `renderLeatherProductionMarkdown()` (LF-only, zero timestamps) and `serializeLeatherProductionJson()` emit byte-identical output across 3 consecutive calls.
3. **Subfolder Barrel Only:** Export all public symbols cleanly from `packages/leather/src/production/index.ts` (do **not** touch `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, or `packages/leather/vitest.stryker.config.ts`!).

## Non-Goals

- Do not touch `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, `packages/leather/vitest.stryker.config.ts`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**` (owned by Track C).
- Do not import OCCT WASM, Three.js, DOM, or browser APIs anywhere in `packages/leather/src/production/**` or `packages/leather/tests/production/**`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-26-track-b.md`:

```bash
npx vitest run packages/leather/tests/production/contoured-grading-and-lacing.test.ts packages/leather/tests/production/hide-yield-and-shop-costing.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
# Verify >= 92% V8 line coverage on both new modules:
npm run test:coverage
# Run local Stryker against BOTH new modules (vitest.stryker.config.ts:12 auto-includes tests/production/*.test.ts!)
# Confirm >= 75% mutation kill rate & 0 RuntimeErrors on EACH module:
npx --workspace=@sjcad/leather stryker run --mutate "src/production/contoured-grading-and-lacing.ts" --concurrency 4
npx --workspace=@sjcad/leather stryker run --mutate "src/production/hide-yield-and-shop-costing.ts" --concurrency 4
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,500 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H22-T3` + `H22-T4`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H22-T3` + `H22-T4`):** Both pure-TS test suites pass `100%` proving `EQ-LEATH-014` (`Trap L5`–`L7`, `US 36`/`10°` `41.001264 mm` stitch diff `<= 1e-6 mm`, Hamilton Reconciliation #1 `US 26`/`25°` `phi > pi` AABB guard, all `5` fasteners & boundary flips, `2-yard rule` & `62.812919 mm` kerf spiral disc) and `EQ-LEATH-015` (`Trap L8`–`L10`, `92,903.04 mm²/ft²` `<= 1e-12`, Hamilton Reconciliations #2 & #3 `+7.639%`/`-7.097%` & `5`/`7` belly rows, `23` vs `5` = `4.600×` Double Bend interlock, `unplaceableSizes`, Zero-Fabrication `unpriced_todo_owner`/`unknown_factor`, `DFM-L04`, `K-08 3×` determinism, `P-13 = 0`).
2. **Coverage, Mutation & Boundary Pass:** Both new modules achieve **`>= 92%` V8 line coverage** and **`>= 75%` local Stryker mutation score** with **`0` `RuntimeError`s**, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is `+0 B` vs Stage 0A (`<= Stage 0A`, max `484,500 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `6` allowlisted files (`packages/leather/src/index.ts` & `vitest.stryker.config.ts` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H22-T3`/`H22-T4` CERTIFIED PASS are recorded.
