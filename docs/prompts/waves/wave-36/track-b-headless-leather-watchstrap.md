# Wave 36 Phase 36A — Track B (`W36-HEADLESS-LEATHER-WATCHSTRAP`, `feat/wave-36-track-b`) — Headless Option A `@sjcad/leather` Watch-Strap Padded Bombé Taper, Crown Drape & Curved-Wrist Neutral-Axis Lining Differential (`EQ-LEATH-020`) & Spring-Bar Tube Turn-Back Skive Clearance, `LG-5 <-> HG-1` Lug Fit, Keeper Loop & Tang-Buckle Tongue-Slot / Punch-Hole Ligament Fatigue Bench (`EQ-LEATH-021`, `24/24` Canonical IEEE-754 Cases + Hamilton Reconciliations `#1`, `#4`, `#5`, `0` Config Edits, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 36A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 048](../../../decisions/048-wave-36-v1-25-architecture.md) §3 · [R39](../../../research/R39-wave-36-leather-watch-strap-bombe-taper-skive-bench.md) §3.2, §4.1–§4.2, §5 · [A32](../../../analysis/A32-wave-36-p18-headroom-and-v1-25-metrology.md) §5 & Brief `H32-T3` / `H32-T5` · [WAVE-36-MANIFEST.md](./WAVE-36-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`leather`** (`5e-2 mm` B-Rep / `1e-4 mm` solver; canonical IEEE-754 `mm` Z-up, with `LG-5 <-> HG-1` watch-case lug clearances evaluated to `1e-3 mm`; `N`, `MPa = N/mm²`, `deg`, `%`; `100%` pure TypeScript, `0` OCCT WASM imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18`, Zero-Config-Edit Glob Catch, DAG Purity & Zero-`TS2308`:**
  - `packages/leather/src/index.ts` and `packages/leather/stryker.config.json` are owned exclusively by Track C -> Track B exports ONLY from `packages/leather/src/watchstrap/index.ts` -> **strictly `+0 B` App JS** in Track B!
  - **CRITICAL LIVE CONFIG CATCH (`packages/leather/vitest.stryker.config.ts:12`):** Uses glob `include: ['tests/**/*.test.ts']` -> Track B requires **`0` edits** to `packages/leather/vitest.stryker.config.ts` (both new tests under `packages/leather/tests/watchstrap/` are auto-discovered by Vitest & StrykerJS!).
  - **DAG Reuse (`packages/leather/package.json:18-21`):** `@sjcad/leather` depends cleanly on `@sjcad/interchange` and `@sjcad/kernel` — reuse `ensurePolygonWinding` (CCW outer / CW cutouts), `classifyNonLaserableMaterial` (`DFM-L04`), and `computePatternCuttingRuleMm` (`OR-02`/`OR-11`) with `0` OCCT imports.
  - **Zero-`TS2308` & Wave 37 `W37-R1a` Ready:** All `55` new exports (`28` + `27`) have empirically verified `0` collisions against all `655` existing `@sjcad/leather` exports (`710` combined). Structure all `4` static catalogs (`WATCH_STRAP_PRESET_CATALOG`, `WATCH_STRAP_PLY_MATERIAL_CATALOG`, `SPRING_BAR_HARDWARE_CATALOG`, `TANG_BUCKLE_HARDWARE_CATALOG`) as top-level literal zero-init-deref `Object.freeze({...})` tables so Wave 37 `W37-R1a` (`112 -> 116`) harvests them with `0` domain `.ts` edits!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w36-track-b` on `feat/wave-36-track-b` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 6 files ONLY):**
  1. `packages/leather/src/watchstrap/bombe-taper-wrist-curve.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-LEATH-020`, `28` exports)*
  2. `packages/leather/src/watchstrap/springbar-skive-buckle.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-LEATH-021`, `27` exports)*
  3. `packages/leather/src/watchstrap/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  4. `packages/leather/tests/watchstrap/bombe-taper-wrist-curve.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  5. `packages/leather/tests/watchstrap/springbar-skive-buckle.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `docs/handoffs/sessions/2026-12-19-wave-36-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/leather/src/index.ts` *(Track C ONLY!)*, `packages/leather/stryker.config.json` *(Track C ONLY!)*, `packages/leather/vitest.stryker.config.ts` *(glob already matches!)*, all existing files under `packages/leather/src/`, `packages/assembly/**` *(Track A owns `packages/assembly/stryker.config.json`!)*, `packages/cam/**`, `packages/horology/**`, `packages/interchange/**`, `packages/kernel/**` *(Track A owns `w11-group-q-tools.test.ts` in Phase 36A!)*, `scripts/**`, `.github/workflows/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Based on the context above, deliver the complete pure-TS headless Option A `@sjcad/leather` watch-strap padded bombé taper, crown drape & curved-wrist neutral-axis lining differential engine (`watchstrap/bombe-taper-wrist-curve.ts` `EQ-LEATH-020`) and spring-bar tube turn-back skive clearance, `LG-5 <-> HG-1` lug fit, keeper loop & tang-buckle tongue-slot / punch-hole ligament fatigue engine (`watchstrap/springbar-skive-buckle.ts` `EQ-LEATH-021`) matching all `24/24` dual-runtime verified canonical IEEE-754 cases (`BaseWS1`–`Trap L25b` & `BaseWS2`–`Trap L28c`) to `<= 1e-6`, satisfying ALL code-level binding Hamilton Reconciliations (`#1`, `#4`, `#5` from `A32` §5.3), exact 1:1 `leather` 2D CCW/CW pattern bounds (`<= 1e-4 mm`), finite 3D `Float32Array` overlays, zero-G-code `OR-04` LF-only Markdown/JSON (`findForbiddenCncCodeTokens === []` on BOTH renderers), `>= 92%` V8 line coverage, **`>= 80%` local Stryker mutation kill rate** with `0` `RuntimeError`s on BOTH modules, `K-08 3×` byte-identical determinism, `P-13 = 0`, and strictly `+0 B` App JS.

## Technical Specification

Follow the exact exported types, constants, functions, validation guards, 2D pattern schemas, and governing physics in `R39` §3.2 & §4.1–§4.2, strictly enforcing Binding Hamilton Reconciliations `#1`, `#4`, and `#5` (`A32` §5.3):

1. **Module 1 — `packages/leather/src/watchstrap/bombe-taper-wrist-curve.ts` (`<= 520 LOC`, `EQ-LEATH-020`, `28` Exports):**
   - Export all `28` zero-`TS2308` symbols from `R39` §3.2 (`WatchStrapBombeErrorCode`, `WatchStrapBombeError extends RangeError`, `WatchStrapBombeSourceTag`, `WatchStrapPresetId`, `WatchStrapBombeTipProfile`, `WatchStrapBombeCrownProfile`, `WatchStrapPlyMaterialId`, `WatchStrapGluingMode`, `WatchStrapCrownStitchStatus`, `WatchStrapCreaseStatus`, `WatchStrapWristBendStatus`, `WatchStrapPresetSpec`, `WatchStrapPlyMaterialSpec`, `WATCH_STRAP_PRESET_CATALOG`, `WATCH_STRAP_PLY_MATERIAL_CATALOG`, `DEFAULT_WATCH_STRAP_CORE_WIDTH_RATIO`, `DEFAULT_WATCH_STRAP_FEATHER_RAMP_MM`, `FLAT_GLUE_WRIST_BUCKLE_FAIL_PCT`, `WatchStrapBombeTaperInput`, `WatchStrapBombeTaperResult`, `WatchStrapBombePatternSetResult`, `computeStrapWidthAtStationMm()`, `computeEllipticalCrownDrapeMm()`, `evaluateWatchStrapBombeTaper()`, `buildWatchStrapBombePatternSet()`, `buildWatchStrapBombeOverlay3D()`, `renderWatchStrapBombeMarkdown()`, `serializeWatchStrapBombeJson()`).
   - **Binding Hamilton Reconciliations `#4` & `#5` (Mandatory):**
     - When `coreThicknessMm === 0` (flat unpadded strap, e.g. `BaseWS1-Flat`), `co2LaserSafe` evaluates ONLY `outerShell` and `lining` (never falsely flagging an unused `coreMaterialId`!). `co2LaserBlocked = !co2LaserSafe` routes to `'clicker-die-or-drag-knife'` without falsifying geometric `passed`.
     - `sourceTag` flips strictly from `'reference-default'` to `'owner-measured'` iff any of `{ customOuterShellModulusMpa, customCoreModulusMpa, customLiningModulusMpa, customOuterGrainFailStrainPct }` is defined (`!== undefined`).
     - `renderWatchStrapBombeMarkdown()` MUST emit LF-only (`0` `\r`), zero-timestamp Markdown passing `findForbiddenCncCodeTokens(md).length === 0` (never emit bare `"M1"`/`"M2"`/`"G0"`/`"G1"` tokens!).
     - Exact `BaseWS1` 2D CCW envelopes: `outerShellLongEnd = 115.000000 × 22.285068 mm`, `liningLongEnd = 110.907261 × 20.000000 mm`, `bombeCoreFiller = 74.000000 × 11.200000 mm` (`2` patterns when `coreThicknessMm === 0`); finite 3D `Float32Array` overlay.
   - **Verified `<= 1e-6` Fixtures (`R39` §4.1, `A32` §5.2 — ALL `12` M1 Cases):**
     - `BaseWS1` (`dW=1.285068`, `Wcut=22.285068`, `cStCore=2.2000`, `yNA=2.131788`, `k=0.546612`, `dLl=-4.092739`, `epsO=5.180543%`, `epsL=-6.245756%`, `PASS`), `BaseWS1-Ellip` (`dW=1.417677`, `Wcut=22.417677`, `yNA=2.234591`, `dLl=-4.290107`, `PASS`), `BaseWS1-Tool` (`dW=1.822540`, `Wcut=24.822540`, `yNA=2.623399`, `dLl=-5.036565`, `PASS`), `BaseWS1-Flat` (`dW=0`, `Wcut=19.0`, `cStCore=7.0`, `yNA=1.067538`, `flat-ok/ok/flat-ok`, `PASS`), `BaseWS1-Cal` (`yNA=2.251974`, `k=0.577429`, `'owner-measured'`, `PASS`), `Trap L23a` (`cStCore=-0.40`, `'core-overlaps-stitch-fail'`), `Trap L23b` (`cStCore=0.60`, `'tight-crown-margin-warn'`), `Trap L23c` (`cCrSt=0.40`, `'crease-too-close-fail'`), `Trap L24a` (`epsO=18.960763%`, `'outer-grain-crack-fail'`), `Trap L24b` (`gluingMode='flat-glued'`, `'flat-glue-lining-buckle-fail'`), `Trap L25a` (`zermatt-chrome-lining`, `co2LaserSafe=false`, `passed=true`), `Trap L25b` (`poron-foam-core`, `co2LaserSafe=false`, `passed=true`).

2. **Module 2 — `packages/leather/src/watchstrap/springbar-skive-buckle.ts` (`<= 520 LOC`, `EQ-LEATH-021`, `27` Exports):**
   - Export all `27` zero-`TS2308` symbols from `R39` §3.2 (`SpringBarPresetId`, `TangBucklePresetId`, `WatchStrapBombeWorkbenchMode`, `WatchStrapLugFitStatus`, `WatchStrapLugSkiveStatus`, `WatchStrapKeeperFitStatus`, `WatchStrapTongueSlotStatus`, `WatchStrapPunchFatigueStatus`, `SpringBarHardwareSpec`, `TangBuckleHardwareSpec`, `SPRING_BAR_HARDWARE_CATALOG`, `TANG_BUCKLE_HARDWARE_CATALOG`, `MIN_LUG_AXIAL_CLEARANCE_MM`, `MAX_LUG_AXIAL_CLEARANCE_MM`, `MIN_LUG_SKIVE_THICKNESS_MM`, `DEFAULT_KEEPER_SPLICE_ALLOWANCE_MM`, `WatchStrapHardwareSkiveInput`, `WatchStrapHardwareSkiveResult`, `WatchStrapHardwarePatternSetResult`, `WatchStrapBombeWorkbenchInput`, `WatchStrapBombeWorkbenchResult`, `evaluateWatchStrapHardwareSkive()`, `buildWatchStrapHardwarePatternSet()`, `buildWatchStrapHardwareOverlay3D()`, `buildWatchStrapBombeWorkbench()`, `renderWatchStrapWorkbenchMarkdown()`, `serializeWatchStrapWorkbenchJson()`).
   - **Binding Hamilton Reconciliations `#1`, `#4` & `#5` (Mandatory):**
     - `sourceTag` flips strictly from `'reference-default'` to `'owner-measured'` iff any of `{ leatherTensileStrengthMpa, leatherAllowableBearingMpa, leatherShearStrengthMpa, springBarDiameterMm, tubeSleeveOuterDiameterMm, tangWidthMm, tangThicknessMm, bucklePinDiameterMm }` is defined (`!== undefined`).
     - `renderWatchStrapWorkbenchMarkdown()` MUST emit LF-only (`0` `\r`), zero-timestamp Markdown passing `findForbiddenCncCodeTokens(md).length === 0` (`packages/interchange/src/3d/setup-sheet.ts:249`).
     - Exact `BaseWS2` 2D envelopes: `shortEndBucklePiece = 100.744026 × 20.000000 mm` (CCW outer + CW oblong tang-slot `5.500000 × 2.400000 mm`) & `keeperLoopBlank = 57.992920 × 7.000000 mm` (CCW outer + `4` box-fold creases + `6.0 mm` splice skive); unified `buildWatchStrapBombeWorkbench` supporting all `3` modes (`'full-watchstrap-workbench'`, `'bombe-taper-wrist-curve'`, `'springbar-skive-buckle'`) with `K-08 3×` LF-only Markdown/JSON.
   - **Verified `<= 1e-6` Fixtures (`R39` §4.2, `A32` §5.2 — ALL `12` M2 Cases with Reconciliation #1 Complete `BaseWS2-Tool` Inputs):**
     - `BaseWS2` (`Ltb=13.029093`, `cRad=1.0`, `dWax=0.3`, `SFlug=16.32`, `Lkp=57.992920`, `SFslot=12.7296`, `elig=3.7`, `SFsh=7.104`, `SFpn=2.304`, `PASS`), `BaseWS2-QR` (`Ltb=14.471570`, `cRad=1.15`, `SFlug=12.0768`, `PASS`), **`BaseWS2-Tool` (Rec. #1 exact inputs: `lugWidthMm: 22.0, caseLugOpeningMm: 22.35, buckleWidthMm: 20.0, springBarPresetId: 'heavy-2.0mm', bucklePresetId: 'tool-pre-v-3.5mm', totalLugThicknessMm: 4.8, skivedFoldThicknessMm: 1.0, buckleFoldThicknessMm: 1.0, strapThicknessAtKeeperMm: 3.2, strapThicknessAtHolesMm: 3.2, adjustmentHolePitchMm: 7.0, wristDesignTensionN: 50.0` -> `Ltb=14.555309`, `cRad=1.10`, `dWax=0.35`, `SFlug=10.56`, `Lkp=65.192920`, `SFslot=7.68`, `elig=3.8`, `SFsh=4.864`, `SFpn=2.688`, `PASS`)**, `BaseWS2-Cal` (`SFlug=17.28`, `SFslot=14.8512`, `SFsh=8.5248`, `'owner-measured'`, `PASS`), `Trap L26a` (`cRad=-0.10`, `'case-wall-rub-fail'`), `Trap L26b` (`dWax=-0.20`, `'lug-width-jam-fail'`), `Trap L26c` (`tSk=0.30`, `'lug-skive-tearout-fail'`), `Trap L27a` (`cH=0.15`, `'keeper-bind-fail'`), `Trap L27b` (`cH=2.40`, `'keeper-loose-slip-fail'`), `Trap L28a` (`cTw=0.05`, `'tang-slot-jam-fail'`), `Trap L28b` (`wCheek=3.75`, `'slot-cheek-tearout-fail'`), `Trap L28c` (`elig=2.0`, `SFsh=1.333333`, `SFpn=0.80`, `'hole-ligament-tearout-fail'`).

3. **Subfolder Barrel (`+0 B` App JS):**
   - Export cleanly from `packages/leather/src/watchstrap/index.ts`; leave `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, AND `packages/leather/vitest.stryker.config.ts` untouched!

## Non-Goals

- Do not touch `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, `packages/leather/vitest.stryker.config.ts`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**`.
- Do not import OCCT WASM, Three.js, DOM, or browser APIs anywhere in `packages/leather/src/watchstrap/**` or `packages/leather/tests/watchstrap/**`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-19-wave-36-track-b.md`:

```bash
npx vitest run packages/leather/tests/watchstrap/bombe-taper-wrist-curve.test.ts packages/leather/tests/watchstrap/springbar-skive-buckle.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run test:coverage  # verify >= 92% V8 line coverage on both new modules
# Run local Stryker against BOTH new modules (auto-discovered via vitest.stryker.config.ts:12 glob!)
# Confirm >= 80% mutation kill rate & 0 RuntimeErrors on EACH module:
TMPDIR=/var/tmp npx --workspace=@sjcad/leather stryker run --mutate "src/watchstrap/bombe-taper-wrist-curve.ts" --concurrency 4
TMPDIR=/var/tmp npx --workspace=@sjcad/leather stryker run --mutate "src/watchstrap/springbar-skive-buckle.ts" --concurrency 4
TMPDIR=/var/tmp npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H32-T3` + `H32-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H32-T3` + `H32-T5`):** Both pure-TS test suites pass `100%` proving `EQ-LEATH-020` (all `12` M1 cases, trapezoidal & Ramanujan-II elliptical drape, 3-layer neutral axis $y_{\text{NA}}/k_{\text{eff}}/EI$, Reconciliation #5 `coreThicknessMm === 0` `DFM-L04` guard & exact `'owner-measured'` trigger set, `BaseWS1` 2D CCW envelopes `115.000000 × 22.285068` / `110.907261 × 20.000000` / `74.000000 × 11.200000 mm`, finite 3D `Float32Array`) and `EQ-LEATH-021` (all `12` M2 cases incl. Reconciliation #1 explicit `BaseWS2-Tool` inputs, `BaseWS2` 2D envelopes `100.744026 × 20.000000` w/ CW oblong tang slot `5.500000 × 2.400000 mm` & `57.992920 × 7.000000 mm`, Reconciliation #4 `findForbiddenCncCodeTokens === []` on BOTH `renderWatchStrapBombeMarkdown()` and `renderWatchStrapWorkbenchMarkdown()`, Reconciliation #5 `'owner-measured'` trigger set, `K-08 3×` LF-only determinism across all `3` modes, `P-13 = 0`) to `<= 1e-6`.
2. **Coverage, Mutation & Boundary Pass:** Both new modules (`<= 520 LOC` each, all `4` static catalogs zero-init-deref `Object.freeze`) achieve **`>= 92%` V8 line coverage** and **`>= 80%` local Stryker mutation score** with **`0` `RuntimeError`s**, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is strictly `+0 B` vs Stage 0A (`<= Stage 0A`, max `484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `6` allowlisted files (`packages/leather/src/index.ts`, `stryker.config.json`, and `vitest.stryker.config.ts` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H32-T3`/`H32-T5` CERTIFIED PASS are recorded.
