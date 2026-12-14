# Wave 29 Phase 29A — Track B (`W29-HEADLESS-LEATHER-FORMING-SEAM`, `feat/wave-29-track-b`) — Headless Option A `@sjcad/leather` Wet-Molding Tooling Compensation (`EQ-LEATH-016`) & Gusset Corner-Dart Relief / Piping Inversion / Lockstitch vs Saddle-Stitch Tension Balance (`EQ-LEATH-017`, `Trap L11`–`Trap L16` + Hamilton Reconciliations `#1`–`#3`, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 29A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 041](../../../decisions/041-wave-29-v1-18-architecture.md) §3 · [R32](../../../research/R32-wave-29-v1-18-scope.md) §3.2–§3.3, §4.1–§4.2, §5 · [A25](../../../analysis/A25-wave-29-p18-headroom-and-v1-18-metrology.md) §3.4, §5 & Brief `H25-T3` / `H25-T5` · [WAVE-29-MANIFEST.md](./WAVE-29-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`leather`** (`5e-2 mm` B-Rep / `1e-4 mm` solver; canonical IEEE-754 `mm` Z-up, `N`, `kN`, `MPa`, `°`; `100%` pure TypeScript, `0` OCCT WASM imports, `0` runtime `@sjcad/kernel` imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18`, Zero-`TS2308` & Zero-Config Stryker Auto-Discovery:**
  - `packages/leather/src/index.ts` and `packages/leather/stryker.config.json` are owned exclusively by Track C -> Track B exports ONLY from `packages/leather/src/forming/index.ts` -> **strictly `+0 B` App JS** in Track B!
  - `packages/leather/vitest.stryker.config.ts:12` uses `include: ['tests/**/*.test.ts']` glob -> **auto-discovers** both new `tests/forming/*.test.ts` suites with **`0` config edits!**
  - Verified **`0` `TS2308` collisions** across all `39` exported symbols (`19` wet-molding + `20` corner-dart/seam-balance) against all `572` existing exports in `packages/leather/src/**` (`611` total).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w29-track-b` on `feat/wave-29-track-b` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 6 files ONLY):**
  1. `packages/leather/src/forming/wet-molding-tooling.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-LEATH-016`)*
  2. `packages/leather/src/forming/gusset-darts-and-seam-balance.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-LEATH-017`)*
  3. `packages/leather/src/forming/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  4. `packages/leather/tests/forming/wet-molding-tooling.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  5. `packages/leather/tests/forming/gusset-darts-and-seam-balance.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `docs/handoffs/sessions/2026-12-14-wave-29-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/leather/src/index.ts` *(Track C ONLY!)*, `packages/leather/stryker.config.json` *(Track C ONLY!)*, `packages/leather/vitest.stryker.config.ts` *(`0` edits needed!)*, all existing files under `packages/leather/src/`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/kernel/**` *(Track A owns `w11-group-q-tools.test.ts` in Phase 29A!)*, `scripts/**`, `.github/workflows/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Based on the context above, deliver the complete pure-TS headless Option A `@sjcad/leather` forming & seam-mechanics engine (`forming/wet-molding-tooling.ts` `EQ-LEATH-016` + `forming/gusset-darts-and-seam-balance.ts` `EQ-LEATH-017`) satisfying every physical metrology trap (`Trap L11`–`Trap L16`) plus ALL `3` code-level binding Hamilton Reconciliations (`#1`–`#3` from `A25` §5.3), `>= 92%` V8 line coverage, **`>= 80%` local Stryker mutation kill rate** with `0` `RuntimeError`s on BOTH modules, `K-08 3×` byte-identical LF-only Markdown/JSON determinism, `P-13 = 0`, and strictly `+0 B` App JS.

## Technical Specification

Follow the exact exported types, constants, functions, and governing physics in `R32` §3.2–§3.3 & §4.1–§4.2, strictly enforcing ALL `3` code-level binding Hamilton Reconciliations (`A25` §5.3):

1. **Module 1 — `packages/leather/src/forming/wet-molding-tooling.ts` (`<= 520 LOC`, `EQ-LEATH-016`, `Trap L11`–`Trap L13` + Binding Hamilton Reconciliation `#1`):**
   - Export all `19` zero-`TS2308` symbols from `R32` §3.2 (`LeatherFormingErrorCode`, `LeatherFormingError extends RangeError`, `FormingSourceTag`, `WetMoldCavityFitStatus`, `WetMoldStretchStatus`, `WetMoldPressForceStatus`, `KN_PER_US_SHORT_TON = 8.896443230521`, `REFERENCE_WET_STRETCH_WARN_PCT = 18.0`, `REFERENCE_WET_STRETCH_CRACK_PCT = 25.0`, `DEFAULT_WET_COMPRESSION_RATIO = 0.15`, `DEFAULT_WET_SLIDE_CLEARANCE_MM = 0.35`, `DEFAULT_DRY_SHRINKAGE_FRACTION = 0.02`, `WetMoldBuckInput`, `WetMoldToolingResult`, `WetMoldPatternSetResult`, `evaluateWetMoldTooling()`, `buildWetMoldPatternSet()`, `renderWetMoldCalculationMarkdown()`, `serializeWetMoldReportJson()`).
   - **Binding Hamilton Reconciliation #1 (Explicit `finishedTrim`, Test 4 Max-Axis Check, `20T/40T` Thresholds & `passed` Predicate):**
     - **(1a) Explicit Post-Mold Trim Dimensions:** Lock strictly `finishedTrimLengthMm = baseFootprintLengthMm + 2 * (stitchClearanceMm + trimMarginMm)` and `finishedTrimWidthMm = baseFootprintWidthMm + 2 * (stitchClearanceMm + trimMarginMm)` (anchored to drafted `L_base`/`W_base`, NOT top `L_b`/`W_b`, preventing a `-2.078 mm` undersize defect!).
     - **(1b) Zero-Fabrication Test 4 Max-Axis Check & Flange Relief:** Lock `requiresFlangeReliefNotches = Math.abs(flangeHoopStrainPct) > 15.0` (i.e. `reliefNotchAngleDeg > 0`). When `measuredWetStretchLimitPct` is supplied (`> 0`), compute `measuredWithinOwnerLimit = Math.max(peakMeridionalStretchPct, cornerCrestBiaxialStretchPct) <= measuredWetStretchLimitPct` (`sourceTag = 'owner-measured'`); when `null`/`undefined`, return `measuredWithinOwnerLimit: null` (`sourceTag = 'reference-default'`).
     - **(1c) `20T/40T` Herman Schwabe Press Thresholds & `passed` Predicate:** Lock `pressForceStatus`: `null -> 'unmeasured_pressure_todo_owner'`, `<= 20.0 -> 'fits_20t_and_40t'`, `(20.0, 40.0] -> 'requires_40t_only'`, `> 40.0 -> 'exceeds_40t_press'`. Lock `WetMoldToolingResult.passed = cavityFitStatus !== 'pinch-shear-fail' && stretchStatus !== 'grain-crack-fail' && (measuredWithinOwnerLimit ?? true) && !presserFootCollision && pressForceStatus !== 'exceeds_40t_press'`.
   - Preserve `DFM-L04` CO₂ laser safety interlock via `classifyNonLaserableMaterial()` (chrome-tanned/PVC -> `co2LaserSafe: false`). Emit `3` closed, non-duplicated CCW outer / CW hole `LeatherPattern2D` patterns (`preMoldBlank`, `postMoldTrim`, `femaleClampFrame` w/ CW cutout) and `K-08 3×` LF-only zero-timestamp Markdown & JSON.
   - **Verified `<= 1e-6` Fixtures (`Trap L11`–`Trap L13`):**
     - **Baseline A PASS (`LG-4`):** `L_b=120, W_b=50, H_b=16, R_e=10, R_c=15, theta_d=8°, t_0=2.8, c_wet=0.15, c_slide=0.35, eta_slip=0.75, s_dry=0.02, c_stitch=5.0, m_trim=4.0, w_flange=20.0` -> `t_wet=2.380000`, `g_rec=2.730000`, `L_base=122.077680`, `L_cav=127.537680`, `W_cav=57.537680`, `s_wall=25.783350`, `x_proj=13.714271`, `deltaDraw=12.069078`, `epsBend=11.823683%`, `epsDraw=5.941454%`, `peakStretch=17.765138%`, `biaxCrest=11.115833%`, `t_min=2.139761`, `wallThinning=23.579952%`, `epsHoop=-29.593151%`, `reliefNotchAngle=13.133836°`, `finishedTrim=140.077680 × 70.077680`, `preMoldBlank=234.251734 × 162.823162`, `projArea=6136.701896`, `passed: true`, `measuredWithinOwnerLimit: null`, `pressForceStatus: 'unmeasured_pressure_todo_owner'`.
     - **`Trap L11`:** `(a)` `g_cand=1.80` -> `L_cav=125.677680`, `'pinch-shear-fail'`, `passed: false`; `(b)` `g_cand=4.50` -> `L_cav=131.077680`, `'loose-wrinkle-warn'`.
     - **`Trap L12`:** `H_b=32, R_e=3, R_c=6, theta_d=2°, t_0=3.6, eta_slip=0.40` -> `t_wet=3.06`, `s_wall=39.259311`, `peakStretch=68.000305%`, `t_min=1.557433`, `wallThinning=56.737977%`, `reliefNotchAngle=49.431307°`, `'grain-crack-fail'`, `presserFootCollision: true` (`5.0 < 5.6`), `passed: false`; plus Baseline A w/ `measuredWetStretchLimitPct = 15.0` -> `measuredWithinOwnerLimit: false`, `sourceTag: 'owner-measured'`, `passed: false`.
     - **`Trap L13`:** Baseline A w/ `c_stitch=3.0, formingPressureMpa=0.50` -> `minStitchClearanceMm=4.800000`, `presserFootCollision: true`, `passed: false`, `finishedTrim=136.077680 × 66.077680`, `preMoldBlank=230.170101 × 158.741530`, `requiredForceKn=3.068351`, `requiredPressTons=0.344896` (`'fits_20t_and_40t'`); also test `'requires_40t_only'` & `'exceeds_40t_press'`.

2. **Module 2 — `packages/leather/src/forming/gusset-darts-and-seam-balance.ts` (`<= 520 LOC`, `EQ-LEATH-017`, `Trap L14`–`Trap L16` + Binding Hamilton Reconciliations `#2`–`#3`):**
   - Export all `20` zero-`TS2308` symbols from `R32` §3.3 (`LeatherFormingWorkbenchMode`, `TurnedBagTemper`, `TurnedCornerStatus`, `SeamStitchMode`, `NeedleFitStatus`, `SeamTensionBalanceStatus`, `SeamGoverningFailureMode`, `GussetCornerDartInput`, `GussetCornerDartResult`, `GussetCornerDartPatternResult`, `SeamTensionBalanceInput`, `SeamTensionBalanceResult`, `LeatherFormingWorkbenchInput`, `LeatherFormingWorkbenchResult`, `evaluateGussetCornerDart()`, `buildDartedBagPanelAndPiping()`, `evaluateSeamTensionBalance()`, `buildLeatherFormingWorkbench()`, `renderLeatherFormingMarkdown()`, `serializeLeatherFormingJson()`).
   - **Binding Hamilton Reconciliation #2 (`EQ-LEATH-017` Output Formulas, `TurnedCornerStatus` Priority & Contour Bounds):**
     - **(2a) Missing Formulas:** Lock `cornerHoopCompressionRatio = cornerExcessArcMm / (theta_c * cornerStitchRadiusMm)` and `dartAngularStepDeg = cornerSweepDeg / dartCountPerCorner`.
     - **(2b) Strict Precedence (`radiusCollapse` FIRST!):** Lock `turnStatus = radiusCollapse ? 'corner-radius-collapse' : turnInversionIndex > warnMax ? 'unturnable-crease-fail' : turnInversionIndex > okMax ? 'skive-required-warn' : 'ok'` and `GussetCornerDartResult.passed = !radiusCollapse && !pipingPinchFail && turnStatus !== 'unturnable-crease-fail'`.
     - **(2c) Piping & Panel Bounds:** When `d_pipe > 0`, require `pipingWrapThicknessMm > 0` (`INVALID_CORNER_DART_PARAMS`); when `d_pipe === 0`, return `hasPiping: false`, `minPipingSeamAllowanceMm: 0`, `pipingStripWidthMm: 0`, `pipingPinchFail: false`. Require `panelWidthMm > 2 * (R_s + m)` and `panelHeightMm > 2 * (R_s + m)`.
   - **Binding Hamilton Reconciliation #3 (`Trap L16` Exact Inputs & Mode-Specific Gates — Zero Dead Stryker Branches!):**
     - **(3a) Locked Exact `Trap L16` Inputs:** Cobra Class 4 `#277/#207`: `topThreadDiaMm=0.59, bobbinThreadDiaMm=0.50, topBreakStrengthN=178, bobbinBreakStrengthN=133, holeLengthMm=1.40, pitchMm=25.4/6, holeDragCoeff=0.35, leatherShearStrengthMpa=15.0`. Hand Saddle (`0.6 mm` Tiger): `topThreadDiaMm=0.60, bobbinThreadDiaMm=0.60, topBreakStrengthN=145, bobbinBreakStrengthN=145, holeLengthMm=1.20` (NOT default `1.40`!), `pitchMm=3.85, stackThicknessMm=4.0`.
     - **(3b) Mode-Specific Gates:**
       - `needleFitStatus`: `'machine-lockstitch-301'` -> `< 2.6: 'needle-too-small-fray-skip'`, `> 4.2: 'needle-too-large-gaping-hole'`, else `'ok'`; `'hand-saddle-stitch'` -> always `'ok'`.
       - `tensionBalanceStatus`: `'machine-lockstitch-301'` -> `z* < 0.35: 'knots-on-top'`, `z* > 0.65: 'knots-on-bottom'`, else `'balanced'`; `'hand-saddle-stitch'` -> `Math.abs(z* - 0.5) > 0.15: 'hand-pull-imbalance'`, else `'balanced'`.
       - `governingFailureMode = leatherNetSeamCapacityN < threadSeamCapacityN ? 'leather-perforation-governed' : 'thread-governed'`.
       - `SeamTensionBalanceResult.passed = needleFitStatus === 'ok' && tensionBalanceStatus === 'balanced' && perforationRatio < 0.50 && governingCapacityN > 0`.
   - **Verified `<= 1e-6` Fixtures (`Trap L14`–`Trap L16`):**
     - **Baseline B + `Trap L14`:** PASS (`LG-3`, `R_s=25, m=8, t_shell=1.6, t_liner=0.8, d_pipe=2.5, t_wrap=0.8, eta_skive=0.45, firm-vegtan`) -> `t_seam=8.900000`, `t_seam_eff=4.895000`, `minPipingM=5.050000`, `pipingStripW=26.367256`, `excessArc=25.132741`, `hoopRatio=0.640000`, `dartCount=7`, `dartMouth=3.590392`, `dartDepth=6.500000`, `dartStep=12.857143°`, `lambdaTurn=0.195800` (`'ok'`, `2` closed patterns). FAIL `(a)` (`R_s=6, m=4.5, d_pipe=3.0, t_wrap=1.0, eta_skive=0`) -> `minPipingM=5.500000`, `pipingPinchFail: true`, `passed: false`. FAIL `(b)` (`R_s=5, m=6`) -> `excessArc=17.278760`, `hoopRatio=2.200000`, `radiusCollapse: true`, `turnStatus: 'corner-radius-collapse'`.
     - **`Trap L15`:** Unpiped (`R_s=15, m=7, t_shell=2.8, t_liner=1.2, firm-vegtan`): `(a)` `eta_skive=0` -> `lambdaTurn=0.533333`, `requiredSkiveForOk=0.531250`, `dartCount=6`, `dartStep=15.000000°`, `'unturnable-crease-fail'`, `passed: false`; `(b)` `eta_skive=0.55` -> `t_seam_eff=3.600000`, `lambdaTurn=0.240000`, `'ok'`, `passed: true`.
     - **`Trap L16`:** PASS (`#277/#207`, `Nm=200`, `6 SPI`, `T=6.4`, `L=100`, `F_bob=10`, `F_top=10.144828`) -> `rho_clr=3.389831`, `phi_fill=0.149525`, `targetTopTensionN=10.144828`, `z*=0.500000`, `stitchCount=23`, `threadCap=3976.700000`, `leatherCap=6425.196850`, `'balanced'`, `'ok'`. FAIL `(a)` (`F_top=18, F_bob=6`) -> `z*=0.252706`, `'knots-on-top'`, `passed: false`. FAIL `(b)` (`Nm=140, F_top=4, F_bob=12`) -> `rho_clr=2.372881` `'needle-too-small-fray-skip'`, `z*=0.753695` `'knots-on-bottom'`, `passed: false`. Hand Saddle (`0.60 mm`, `145 N`, `d_hole=1.20`, `p=3.85`, `T=4.0`) -> `stitchCount=25`, `threadCap=5800.000000`, `leatherCap=4129.870130` `'leather-perforation-governed'`, `singleCutIntegrityRatio=1.0` (vs `0.0` lockstitch; also test `'hand-pull-imbalance'`!).
3. **Subfolder Barrel ONLY:** Export cleanly from `packages/leather/src/forming/index.ts`; leave `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, and `packages/leather/vitest.stryker.config.ts` untouched.

## Non-Goals

- Do not touch `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, `packages/leather/vitest.stryker.config.ts`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**`.
- Do not import OCCT WASM, runtime `@sjcad/kernel`, Three.js, DOM, or browser APIs anywhere in `packages/leather/src/forming/**` or `packages/leather/tests/forming/**`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-14-wave-29-track-b.md`:

```bash
npx vitest run packages/leather/tests/forming/wet-molding-tooling.test.ts packages/leather/tests/forming/gusset-darts-and-seam-balance.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run test:coverage  # verify >= 92% V8 line coverage on both new modules
# Run local Stryker against BOTH new modules (vitest.stryker.config.ts:12 glob auto-discovers both suites!)
# Confirm >= 80% mutation kill rate & 0 RuntimeErrors on EACH module:
npx --workspace=@sjcad/leather stryker run --mutate "src/forming/wet-molding-tooling.ts" --concurrency 4
npx --workspace=@sjcad/leather stryker run --mutate "src/forming/gusset-darts-and-seam-balance.ts" --concurrency 4
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 482,500 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H25-T3` + `H25-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H25-T3` + `H25-T5`):** Both pure-TS test suites pass `100%` proving `EQ-LEATH-016` (Baseline A, `Trap L11`–`Trap L13`, Reconciliation `#1`, Test 4 Zero-Fabrication & owner-measured override, `20T/40T` press statuses, `DFM-L04`, `3` closed CCW/CW patterns) and `EQ-LEATH-017` (Baseline B, `Trap L14`–`Trap L16`, Reconciliations `#2`–`#3`, `radiusCollapse` priority, `55%`-skive recovery, `#277/#207` `10.144828 N`, Hand Saddle `d_hole = 1.20` & `hand-pull-imbalance`, `2` closed patterns, `K-08 3×` LF-only determinism across all `3` workbench modes, `P-13 = 0`) to `<= 1e-6`.
2. **Coverage, Mutation & Boundary Pass:** Both new modules (`<= 520 LOC` each) achieve **`>= 92%` V8 line coverage** and **`>= 80%` local Stryker mutation score** with **`0` `RuntimeError`s**, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is strictly `+0 B` vs Stage 0A (`<= Stage 0A`, max `482,500 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `6` allowlisted files (`packages/leather/src/index.ts`, `stryker.config.json`, `vitest.stryker.config.ts` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H25-T3`/`H25-T5` CERTIFIED PASS are recorded.
