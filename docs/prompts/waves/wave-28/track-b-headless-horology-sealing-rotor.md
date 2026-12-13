# Wave 28 Phase 28A — Track B (`W28-HEADLESS-HOROLOGY-SEALING-ROTOR`, `feat/wave-28-track-b`) — Headless Option D `@sjcad/horology` Watch-Case O-Ring Gland Squeeze & Thermal/Extrusion Sealing (`EQ-HORO-012`) and Automatic Winding Rotor / Magic-Lever & Reverser-Wheel Bench (`EQ-HORO-013`, `Trap H7`–`Trap H12` + Hamilton Reconciliations `#1`–`#4`, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 28A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 040](../../../decisions/040-wave-28-v1-17-architecture.md) §3 · [R31](../../../research/R31-wave-28-v1-17-scope.md) §3.2–§3.3, §4.1–§4.2, §5 · [A24](../../../analysis/A24-wave-28-p18-headroom-and-v1-17-metrology.md) §3.5, §5 & Brief `H24-T3` / `H24-T5` · [WAVE-28-MANIFEST.md](./WAVE-28-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`horology`** (`1e-4 mm` B-Rep / `1e-6 mm` solver; canonical IEEE-754 `mm` Z-up, `g`, `N`, `MPa`, `N·mm`, `°C`, `rad/s²`; `100%` pure TypeScript, `0` OCCT WASM imports, `0` runtime `@sjcad/kernel` imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18`, Zero-`TS2308` & Explicit `vitest.stryker.config.ts` Catch:**
  - `packages/horology/src/index.ts` and `packages/horology/stryker.config.json` are owned exclusively by Track C -> Track B exports ONLY from `packages/horology/src/sealing/index.ts` and `packages/horology/src/winding/index.ts` -> **strictly `+0 B` App JS** in Track B!
  - **CRITICAL CATCH (`A24` §3.5):** `packages/horology/vitest.stryker.config.ts:12-20` uses an explicit `7`-file `include` array (NOT a glob!). Track B MUST append `'tests/sealing/case-oring-gland.test.ts'` and `'tests/winding/automatic-rotor-and-magic-lever.test.ts'` (`7 -> 9`) so local Stryker runs cleanly (`0` conflict with Track A!).
  - Verified **`0` `TS2308` collisions** across all `61` exported symbols (`31` sealing + `30` winding) against all `305` existing exports in `packages/horology/src/**`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w28-track-b` on `feat/wave-28-track-b` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 8 files ONLY):**
  1. `packages/horology/src/sealing/case-oring-gland.ts` *(`[NEW]`, `<= 540 LOC`, `EQ-HORO-012`)*
  2. `packages/horology/src/sealing/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  3. `packages/horology/src/winding/automatic-rotor-and-magic-lever.ts` *(`[NEW]`, `<= 550 LOC`, `EQ-HORO-013`)*
  4. `packages/horology/src/winding/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  5. `packages/horology/tests/sealing/case-oring-gland.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `packages/horology/tests/winding/automatic-rotor-and-magic-lever.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  7. `packages/horology/vitest.stryker.config.ts` *(`[EDIT]` `L12-20`: append `'tests/sealing/case-oring-gland.test.ts'` & `'tests/winding/automatic-rotor-and-magic-lever.test.ts'` to explicit `7 -> 9` `include` array)*
  8. `docs/handoffs/sessions/2026-12-13-wave-28-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/horology/src/index.ts` *(Track C ONLY!)*, `packages/horology/stryker.config.json` *(Track C ONLY!)*, all existing files under `packages/horology/src/`, `packages/assembly/**`, `packages/leather/**`, `packages/cam/**`, `packages/kernel/**`, `scripts/**`, `.github/workflows/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Based on the context above, deliver the complete, pure-TS headless Option D `@sjcad/horology` engine (`sealing/case-oring-gland.ts` `EQ-HORO-012` + `winding/automatic-rotor-and-magic-lever.ts` `EQ-HORO-013`) satisfying every physical metrology trap (`Trap H7`–`Trap H12`) plus ALL `4` code-level binding Hamilton Reconciliations (`#1`–`#4` from `A24` §5.3), `>= 92%` V8 line coverage, **`>= 78%` local Stryker mutation kill rate** with `0` `RuntimeError`s on BOTH modules, `K-08 3×` byte-identical LF-only Markdown/JSON determinism, `P-13 = 0`, and `+0 B` App JS.

## Technical Specification

Follow the exact exported types, constants, functions, and mathematical definitions in `R31` §3.2–§3.3 & §4.1–§4.2, strictly enforcing ALL `4` code-level binding Hamilton Reconciliations (`A24` §5.3):

1. **Module 1 — `packages/horology/src/sealing/case-oring-gland.ts` (`<= 540 LOC`, `EQ-HORO-012`, `Trap H7`–`Trap H9` + Hamilton Reconciliations `#2` & `#4`):**
   - Export all `31` zero-`TS2308` symbols from `R31` §3.2 (`HorologySealingErrorCode`, `HorologySealingError extends RangeError`, `SealingSourceTag`, `ORingGlandOrientation`, `ElastomerCompoundId`, `WatchCaseAlloyId`, `WaterResistanceScreeningTier`, `ORingSqueezeStatus`, `ORingFillStatus`, `ORingColdStatus`, `ORingExtrusionStatus`, `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`, `REFERENCE_AMBIENT_TEMP_C`, `SEAWATER_DENSITY_KG_PER_M3`, `FRESHWATER_DENSITY_KG_PER_M3`, `DEFAULT_EXTRUSION_LIP_INDEX_LIMIT`, `ELASTOMER_COMPOUND_CATALOG`, `WATCH_CASE_ALLOY_CATALOG` [all `sourceTag: 'reference-default'`, `0` copyrighted ISO 22810 / DIN 8310 / ISO 3601 / Parker tables!], `computeGentYoungsModulusMpa()`, `computeHydrostaticPressureMpa()`, `classifyWaterResistanceScreeningTier()`, `analyzeWatchCaseORingGland()`, `evaluateWatchCaseORingDepthSweep()`, `renderCaseORingGlandMarkdown()`, `serializeCaseORingGlandJson()`).
   - **Binding Hamilton Reconciliation #2 (Hertzian Full Width, Orientation-Dependent $D_{g,\text{mean}}$ & Zero-Denominator Guards):**
     - **(2a) Full Contact Width:** Compute `const halfContactWidthMm = Math.sqrt((2 * fLine * dEff * (1 - nu * nu)) / (Math.PI * E)); const contactBandWidthMm = 2 * halfContactWidthMm;` (`= 0.391281 mm` on Ref 1) and `const dryContactStressMpa = (2 * fLine) / (Math.PI * halfContactWidthMm);` (`= 1.814553 MPa`).
     - **(2b) Orientation-Dependent $D_{g,\text{mean}}$:** Lock `const glandMeanDiaMm = orientation === 'axial-caseback' ? installedInnerDiameterMm + glandWidthMm : installedInnerDiameterMm + glandDepthMm;` (matches Ref 1 `78.967177%`, Ref 2 `73.787638%`, Trap H8a `92.024874%` to `<= 1e-12`).
     - **(2c) $\nu = 0.50$, Negative-Squeeze & `targetDepthM === 0` Guards:** Validate `0 < nu <= 0.5`; set `maxAnalyticalSafeBar = 0` immediately whenever `effectiveSqueezeFraction <= 0` (`dryContactStressMpa <= 0`); guard `const contactLimitMpa = nu >= 0.5 - 1e-12 ? Number.POSITIVE_INFINITY : (dryContactStressMpa * (1 - nu)) / (1 - 2 * nu);` (eliminating `0/0 = NaN` on `Trap H7(b)` when `measuredPoissonRatio === 0.50`!); and when `targetDepthM === 0` (`hydrostaticPressureMpa === 0`), return `extrusionSafetyFactor = Number.POSITIVE_INFINITY` in TS with `NaN`-free Markdown/JSON formatting.
   - **Binding Hamilton Reconciliation #4 (`classifyWaterResistanceScreeningTier` Decoupling & `passed` Predicate):**
     - Compute `const geometricGatesPassed = squeezeStatus === 'ok' && fillStatus === 'ok' && coldStatus === 'ok' && !stretchCritical && dryContactStressMpa > 0;` and pass `geometricGatesPassed` into `classifyWaterResistanceScreeningTier(maxAnalyticalSafeBar, geometricGatesPassed)` (`< 3 -> 'unrated'`, `[3, 5) -> '3-atm-30m'`, `[5, 10) -> '5-atm-50m'`, `[10, 20) -> '10-atm-100m'`, `[20, 30) -> '20-atm-200m'`, `>= 30 -> '30-atm-300m-plus'`). Lock `result.passed = geometricGatesPassed && extrusionStatus === 'ok' && contactSealingMarginMpa > 0;`. Verify `Trap H9` (`300 m` NBR 60A, $SF_{\text{ext}} = 0.454593$) returns `passed: false`, `extrusionStatus: 'extrusion-blowout-fail'`, **`analyticalRatingTier: '5-atm-50m'`**, while `Trap H7(b)` (`no-contact-leak`) returns **`'unrated'`**.
   - Include verbatim **`CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`** on `result.disclaimer`, Markdown sheet, and JSON report (`K-08 3×` LF-only zero-timestamp).
2. **Module 2 — `packages/horology/src/winding/automatic-rotor-and-magic-lever.ts` (`<= 550 LOC`, `EQ-HORO-013`, `Trap H10`–`Trap H12` + Hamilton Reconciliations `#1`, `#3` & `#4`):**
   - **Binding Hamilton Reconciliation #1 (Exact Barrel Type Name):** Import **`type MainspringBarrelChronometryInput`** (from `packages/horology/src/chronometry/mainspring-barrel.ts:155` — NOT `MainspringBarrelInput`!), `type MainspringBarrelAnalysis`, `analyzeMainspringBarrel`, `STANDARD_GRAVITY_M_PER_S2`, `NMM_PER_GFMM`, and `GFMM_PER_NMM` from `../chronometry/mainspring-barrel.js`. Export all `30` zero-`TS2308` symbols from `R31` §3.3 (`ROTOR_ALLOY_CATALOG`, `ROTOR_BEARING_CATALOG`, `CASE_ROTOR_WORKBENCH_PRESETS` [all `5` presets, `sourceTag: 'reference-default'`], `computeCompositeRotorMassProperties()`, `analyzeAutomaticRotorWinding()`, `evaluateCaseRotorWorkbench()`, `renderAutomaticRotorMarkdown()`, `serializeAutomaticRotorJson()`, `renderCaseRotorBenchMarkdown()`, `serializeCaseRotorBenchJson()`).
   - **Binding Hamilton Reconciliation #3 ($\sin(\pi)$ Clamp, Magic-Lever Degree Conversion & Zero-Capture Guard):**
     - **(3a) `Trap H11(c)` $\theta_s = 180^\circ$ Exact Zero Clamp:** Lock `const sinTs = Math.abs(sectorHalfAngleDeg - 180) <= 1e-12 ? 0 : Math.sin(ts);` so $\theta_s = 180^\circ$ produces exact `0` for `M_1`, `r_cm`, and `tau_grav_max` (no `2.088e-15` IEEE-754 residual!).
     - **(3b) Magic-Lever Degree Conversion:** Convert `const reversalDeadAngleDeg = ((Math.PI * alphaDrop * pawlPitchMm) / (2 * eCam)) * (180 / Math.PI);` (`= 36.285395°` on Trap H10, `72.570790°` on Trap H12a) before `deadAngleCaptureFactor = Math.max(0, 1 - reversalDeadAngleDeg / wristSwingAngleDeg)`.
     - **(3c) Zero-Capture Guard:** When `directionalCaptureFactor * deadAngleCaptureFactor <= 0`, return `effectiveTurnsPerDay = Number.POSITIVE_INFINITY`, `rotorRevsToFullWind = Number.POSITIVE_INFINITY`, `estimatedHoursToFullWind = Number.POSITIVE_INFINITY`, and `passed = false` (`0` `NaN`).
   - **Binding Hamilton Reconciliation #4 (`EQ-HORO-013` `passed` Predicate):** Lock `result.passed = !stalled && !pawlSkip && windTorqueSafetyFactor >= targetTorqueMargin && bearingShockSafetyFactor >= 1.0 && deadAngleCaptureFactor > 0;` (emitting an advisory warning whenever `1.0 <= bearingShockSafetyFactor < 1.25`).
   - Exact `<= 1e-6` parity on live `wrist-28k8` slipping-bridle coupling (`4.725741922 N·mm`, `6.851592014` turns, `NMM_PER_GFMM` parity `<= 1e-12`), `Trap H10` (`SF_wind = 2.734395`, `phi_min = 21.496010°`, `TPD_eff = 531.857589`, `alpha_rotor = 663.766208`, `SF_shock = 1.394888` vs `0.736191` sleeve), `Trap H11(a)/(b)/(c)` (brass stall `SF = 0.750805`, tungsten rescue `SF = 2.172479`, `180°` exact zero stall), and `Trap H12(a)/(b)` (`pawlSkip = true` & unidirectional `90°` `TPD_eff = 1,364.210526` `+136.842%`).
3. **Subfolder Barrels & Explicit Stryker Test Registration:** Export cleanly from `packages/horology/src/sealing/index.ts` and `packages/horology/src/winding/index.ts`, and append both new test paths to `packages/horology/vitest.stryker.config.ts:12-20` (`7 -> 9`; do **not** touch `packages/horology/src/index.ts` or `packages/horology/stryker.config.json`!).

## Non-Goals

- Do not touch `packages/horology/src/index.ts`, `packages/horology/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**` (owned by Track C).
- Do not import OCCT WASM, runtime `@sjcad/kernel`, Three.js, DOM, or browser APIs anywhere in `packages/horology/src/{sealing,winding}/**` or `packages/horology/tests/{sealing,winding}/**`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-13-wave-28-track-b.md`:

```bash
npx vitest run packages/horology/tests/sealing/case-oring-gland.test.ts packages/horology/tests/winding/automatic-rotor-and-magic-lever.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run test:coverage  # verify >= 92% V8 line coverage on both new modules
# Run local Stryker against BOTH new modules (vitest.stryker.config.ts now includes both test suites!)
# Confirm >= 78% mutation kill rate & 0 RuntimeErrors on EACH module:
npx --workspace=@sjcad/horology stryker run --mutate "src/sealing/case-oring-gland.ts" --concurrency 4
npx --workspace=@sjcad/horology stryker run --mutate "src/winding/automatic-rotor-and-magic-lever.ts" --concurrency 4
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,500 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H24-T3` + `H24-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H24-T3` + `H24-T5`):** Both pure-TS test suites pass `100%` proving `EQ-HORO-012` (Ref 1, Ref 2, `Trap H7`–`Trap H9`, Hamilton Reconciliations `#2` & `#4`: `contactBandWidthMm = 2 * halfContactWidthMm = 0.391281 mm`, orientation-dependent `D_g,mean`, `0`-`NaN` `Trap H7(b)` even at `measuredPoissonRatio = 0.50`, `targetDepthM = 0` guard, `Trap H9` `passed: false` + `'5-atm-50m'`, verbatim `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`) and `EQ-HORO-013` (`MainspringBarrelChronometryInput` Reconciliation `#1`, live `wrist-28k8` `4.725741922 N·mm` `NMM_PER_GFMM` parity `<= 1e-12`, `Trap H10`–`Trap H12`, Hamilton Reconciliations `#3` & `#4`: exact `0` `M1`/`r_cm`/`tau_grav` on `Trap H11(c)` `180°`, Magic-Lever `180/π` degree conversion `36.285395°`/`72.570790°`, zero-capture guard, exact `passed` predicate, `K-08 3×` LF-only determinism across all `5` presets, `P-13 = 0`).
2. **Coverage, Mutation & Boundary Pass:** Both new modules achieve **`>= 92%` V8 line coverage** and **`>= 78%` local Stryker mutation score** with **`0` `RuntimeError`s**, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is `+0 B` vs Stage 0A (`<= Stage 0A`, max `484,500 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `8` allowlisted files (`packages/horology/src/index.ts` & `stryker.config.json` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H24-T3`/`H24-T5` CERTIFIED PASS are recorded.
