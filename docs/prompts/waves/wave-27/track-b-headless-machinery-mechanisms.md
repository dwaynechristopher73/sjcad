# Wave 27 Phase 27A — Track B (`W27-HEADLESS-MACHINERY-MECHANISMS`, `feat/wave-27-track-b`) — Headless Option B Industrial Machinery Planar Mechanism Kinematics (Grashof 4-Bar, Offset Crank-Slider, Radial Disc Cam-Follower — `EQ-ASSY-006`) & Bolted-Joint / Shaft-Keyway Torque-Deflection Bench (`EQ-ASSY-007`, `Trap M4`–`M9`, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 27A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 039](../../../decisions/039-wave-27-v1-16-architecture.md) §3 · [R30](../../../research/R30-wave-27-v1-16-scope.md) §3.2–§3.3, §4.1–§4.2, §5 · [A23](../../../analysis/A23-wave-27-p18-headroom-and-v1-16-metrology.md) §2.5, §4 & Brief `H23-T3` / `H23-T4` · [WAVE-27-MANIFEST.md](./WAVE-27-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`machining`** (`1e-3 mm` B-Rep / `1e-5 mm` solver; canonical IEEE-754 `mm` Z-up, `N`, `MPa`, `rad`; `100%` pure TypeScript, `0` OCCT WASM imports, `0` runtime `@sjcad/kernel` imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18`, Zero-`TS2308` & Explicit `vitest.stryker.config.ts` Catch:**
  - `packages/assembly/src/index.ts` and `packages/assembly/stryker.config.json` are owned exclusively by Track C -> Track B exports ONLY from `packages/assembly/src/mechanisms/index.ts` -> **strictly `+0 B` App JS** in Track B!
  - **CRITICAL CATCH (`A23` §2.5):** Unlike `@sjcad/leather`, `packages/assembly/vitest.stryker.config.ts:11-18` uses an explicit `6`-file `include` array (NOT a glob!). Track B MUST append `'tests/mechanisms/planar-kinematics.test.ts'` and `'tests/mechanisms/bolted-joint-and-shaft-keyway.test.ts'` at `L18` so local Stryker runs cleanly (`0` conflict with Track A!).
  - Verified **`0` `TS2308` collisions** across all `56` exported symbols against existing `packages/assembly/src/**`.

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w27-track-b` on `feat/wave-27-track-b` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 7 files ONLY):**
  1. `packages/assembly/src/mechanisms/planar-kinematics.ts` *(`[NEW]`, `<= 580 LOC`)*
  2. `packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts` *(`[NEW]`, `<= 520 LOC`)*
  3. `packages/assembly/src/mechanisms/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  4. `packages/assembly/tests/mechanisms/planar-kinematics.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  5. `packages/assembly/tests/mechanisms/bolted-joint-and-shaft-keyway.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `packages/assembly/vitest.stryker.config.ts` *(`[EDIT]` `L11-18`: append both new `tests/mechanisms/*.test.ts` paths to the explicit `include` array)*
  7. `docs/handoffs/sessions/<YYYY-MM-DD>-wave-27-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/assembly/src/index.ts` *(Track C ONLY!)*, `packages/assembly/stryker.config.json` *(Track C ONLY!)*, all existing files under `packages/assembly/src/`, `packages/leather/**`, `packages/horology/**`, `packages/cam/**`, `packages/kernel/**`, `scripts/**`, `.github/workflows/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Based on the context above, deliver the complete, pure-TS headless Option B Industrial Machinery engine (`planar-kinematics.ts` `EQ-ASSY-006` + `bolted-joint-and-shaft-keyway.ts` `EQ-ASSY-007`) satisfying every physical metrology trap (`Trap M4`–`Trap M9`) plus ALL `3` binding Hamilton IEEE-754 reconciliations (`A23` §4.2), `>= 92%` V8 line coverage, **`>= 78%` local Stryker mutation kill rate** with `0` `RuntimeError`s on BOTH modules, `K-08 3×` byte-identical LF-only output determinism, `P-13 = 0`, and `+0 B` App JS.

## Technical Specification

Follow the exact exported types, constants, functions, and mathematical definitions in `R30` §3.2–§3.3 & §4.1–§4.2, incorporating ALL `3` binding Hamilton precision reconciliations from `A23` §4.2:

1. **Module 1 — `packages/assembly/src/mechanisms/planar-kinematics.ts` (`<= 580 LOC`, `EQ-ASSY-006`, `Trap M4`–`Trap M6` + Hamilton Reconciliation #1):**
   - Export `MechanismErrorCode`, `MechanismError extends RangeError`, `MechanismSourceTag`, `GrashofLinkageClass`, `FourBarAssemblyBranch`, `FourBarLinkageInput`, `FourBarClassification`, `FourBarPoseResult`, `FourBarCycleSweepResult`, `CrankSliderInput`, `CrankSliderPoseResult`, `CrankSliderCycleSweepResult`, `RadialCamMotionLaw`, `RadialCamSegmentSpec`, `RadialCamInput`, `RadialCamSamplePoint`, `RadialCamSynthesisResult`, `PlanarMechanismPresetId`, `PlanarMechanismPreset`, `PLANAR_MECHANISM_PRESETS` (`sourceTag: 'reference-default'`), `classifyGrashofFourBar()`, `solveFourBarPose()`, `sweepFourBarCycle()`, `solveCrankSliderPose()`, `sweepCrankSliderCycle()`, `evaluateRadialCamMotionLaw()`, and `synthesizeRadialDiscCam()`.
   - **Physics, `Trap M4`–`M6` & Hamilton Reconciliation #1:**
     - **Grashof 4-Bar (`Trap M4`):** Exact 6-class Grashof classification, branch-consistent (`open`/`crossed`) closed-form vector-loop position/velocity/acceleration/MA, closure residual `<= 1e-12 mm`, analytic global $\mu_{\min}/\mu_{\max}$ (`100/40/90/70` @ `60°`, $\omega_2 = 10$, $\alpha_2 = 0$: $\theta_3 = 23.095256209^\circ$, $\theta_4 = 87.718322683^\circ$, $\omega_3 = -2.287996530$, $\omega_4 = 3.797809665$, $\alpha_3 = 33.612978953$, $\alpha_4 = 51.181188176$, $\mu_{\min} = 41.752205202^\circ$, nonzero-$\alpha_2 = 7$ FD parity `<= 1e-7`); `Trap M4` `100/45/80/70` flags $\mu_{\min} = 29.737902^\circ < 40^\circ$ (`warning-below-40deg`); change-point `100/40/60/80` flags `isChangePoint`/`singular` (`0` `NaN`/`Infinity`).
     - **Offset Crank-Slider (`Trap M5`):** Strict $|e| + r < l$ guard (`30/100/70` throws `MechanismError('CRANK_SLIDER_LOCKUP')`), exact stroke $S = \sqrt{(l+r)^2 - e^2} - \sqrt{(l-r)^2 - e^2}$ (`30/100/20` -> `S = 61.370286462 mm`, `+1.370286 mm` over naive `2r = 60 mm`, `Q_R = 1.090005707`, `@45°` `x = 121.205843852`, `v_x = -429.411633809`, `a_x = -10,182.727548322`, nonzero-$\alpha_2 = 13$ FD parity `<= 1e-6`).
     - **Radial Disc Cam (`Trap M6` + Binding Hamilton Reconciliation #1):** Exact `cycloidal`, `harmonic`, `poly345`, `dwell` laws, prime circle $R_p = R_b + r_f$, exact offset $\alpha(\theta)$ & $\rho_{\text{pitch}}(\theta)$, dwell check $|p_{\text{cam}}| = R_b \le 10^{-9}\text{ mm}$, `Trap M6` `Rb=18, rf=14, h=20, beta=45°` flagging $\rho_{\text{cam,min}} = -2.004599\text{ mm} < 0$ & $|\alpha_{\max}| = 51.151272^\circ$ (`hasUndercutOrCusp = true`, `exceedsPressureAngleLimit = true`, `passed = false`).
     - **Binding Hamilton Reconciliation #1 (Decoupled Fine Extrema Sub-Grid & Rise/Return Audit):** Compute `maxAbsPressureAngleDeg`, `minConvexPitchRadiusMm`, `minConvexCamRadiusMm`, and `hasUndercutOrCusp` on an internal fine sub-grid (`>= 500` sub-steps per non-dwell segment, decoupled from exported polyline `sampleCount` default `180`) so `poly345` hits `16.811156°` / `49.368957 mm` and `Trap M6` hits `51.151272°` to `<= 1e-6`, AND audit BOTH rise and return segments across `360°` (proving `e = +8 mm` drops rise `17.85° -> 10.661122°` while raising return to `24.900131°`!).
2. **Module 2 — `packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts` (`<= 520 LOC`, `EQ-ASSY-007`, `Trap M7`–`Trap M9` + Hamilton Reconciliations #2 & #3):**
   - Export all `29` symbols specified in `R30` §3.3 (`BOLT_PROPERTY_CLASS_CATALOG`, `BOLT_LUBRICATION_CATALOG`, `CLAMPED_MEMBER_MATERIAL_CATALOG`, `PARALLEL_KEY_CATALOG`, `SHAFT_MATERIAL_CATALOG` — all tagged `sourceTag: 'reference-default'` with zero copyrighted standard tables! — `computeMetricTensileStressAreaMm2()`, `computeFrustumMemberStiffnessNPerMm()`, `evaluateBoltedJoint()`, `selectParallelKeyForShaft()`, `evaluateShaftKeyway()`, `buildMachineryMechanismsBenchReport()`, `renderMachineryBenchMarkdown()`, `serializeMachineryBenchJson()`).
   - **Physics, `Trap M7`–`M9` & Hamilton Reconciliations #2 & #3:**
     - **Bolted Joint (`Trap M7`, `Trap M8` + Binding Hamilton Reconciliation #2):** Exact `M10×1.5` Class `10.9` ($A_t = 57.989597$, $k_b = 460{,}354.968$, two-frusta series $k_m = k_{\text{frustum}}(L_{\text{grip}}/2)/2 = 1{,}935{,}997.227$ [and midplane-converging multi-layer $1/k_m = \sum_j 1/k_j$], $C = 0.192106556$, $n_0 = 2.234114$, $n_p = 1.205072$, $n_L = 3.131814$, $n_f^{\text{Goodman}} = 1.698537$, $n_f^{\text{Soderberg}} = 1.408916$ `<= 1e-6`); `Trap M7` dry torque `72.197048 N·m` on moly `K = 0.12` -> `125.0000% F_p` (`over-yield-trap`, **clamping `goodmanFatigueFactor = Math.max(0, ...)` & `soderbergFatigueFactor = Math.max(0, ...)` so `soderbergFatigueFactor >= 0` never emits `-0.433`!**); guard `externalTensileLoadN === 0` (`Number.POSITIVE_INFINITY` in TS, `NaN`-free Markdown/JSON); `Trap M8` `6061-T6` $L_{e,\min} = 14.301159\text{ mm}$ (`1D = 10 mm` -> `SF = 0.699244`, `stripping-risk`).
     - **Shaft-Keyway (`Trap M9` + Binding Hamilton Reconciliation #3):** `25 mm` `1045 CD` @ `120 N·m` / `60 N·m` proves $\theta_{\text{deg/m}} = 2.260845^\circ/\text{m}$ (`exceeds-stiffness-limit` vs `1.00°/m` & `0.25°/m`), $k_w = 0.760000$, $\sigma'_{\text{conc}} = 219.803520\text{ MPa}$; **LOCK `const hEff = Math.min(keySpec.shaftGrooveDepthT1Mm, keySpec.heightHMm - keySpec.shaftGrooveDepthT1Mm);`** (`= 3.0 mm` for `8×7` key, **NEVER `Math.min(t1, t2) = 3.3 mm`**!) proving $\sigma_{\text{crush}} = 100.000000\text{ MPa}$, $n_{\text{shear}} = 5.696523$ vs $n_{\text{crush,AlHub}} = 2.400000$ (`governingKeyMode = 'crushing'`, **`2.373551×`**); `K-08 3×` byte-identical LF-only zero-timestamp Markdown & JSON calculation sheets.
3. **Subfolder Barrel & Explicit Stryker Test Registration:** Export cleanly from `packages/assembly/src/mechanisms/index.ts` and append both new test paths to `packages/assembly/vitest.stryker.config.ts:11-18` (do **not** touch `packages/assembly/src/index.ts` or `packages/assembly/stryker.config.json`!).

## Non-Goals

- Do not touch `packages/assembly/src/index.ts`, `packages/assembly/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**` (owned by Track C).
- Do not import OCCT WASM, runtime `@sjcad/kernel`, Three.js, DOM, or browser APIs anywhere in `packages/assembly/src/mechanisms/**` or `packages/assembly/tests/mechanisms/**`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-27-track-b.md`:

```bash
npx vitest run packages/assembly/tests/mechanisms/planar-kinematics.test.ts packages/assembly/tests/mechanisms/bolted-joint-and-shaft-keyway.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run test:coverage  # verify >= 92% V8 line coverage on both new modules
# Run local Stryker against BOTH new modules (vitest.stryker.config.ts now includes both test suites!)
# Confirm >= 78% mutation kill rate & 0 RuntimeErrors on EACH module:
npx --workspace=@sjcad/assembly stryker run --mutate "src/mechanisms/planar-kinematics.ts" --concurrency 4
npx --workspace=@sjcad/assembly stryker run --mutate "src/mechanisms/bolted-joint-and-shaft-keyway.ts" --concurrency 4
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,500 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H23-T3` + `H23-T4`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H23-T3` + `H23-T4`):** Both pure-TS test suites pass `100%` proving `EQ-ASSY-006` (`Trap M4`–`M6`, 4-bar `100/40/90/70` `<= 1e-9` & nonzero-$\alpha_2$ FD `<= 1e-7`, `29.737902°` jamming & change-point `0` `NaN`, crank-slider `S = 61.370286462 mm` / `Q_R = 1.090005707` & lockup throw, cam `cycloidal`/`harmonic`/`poly345` `<= 1e-6` using **Hamilton Reconciliation #1 fine internal extrema sub-grid** + `e=+8` return asymmetry `24.900131°`, `Trap M6` `-2.004599 mm` undercut) and `EQ-ASSY-007` (`Trap M7`–`M9`, M10 Class 10.9 `<= 1e-6`, **Hamilton Reconciliation #2** non-negative `Trap M7` clamp + `P === 0` guard + two-frusta series `k_m`, `14.301159 mm` 6061-T6 stripping, `2.260845°/m` shaft wind-up, **Hamilton Reconciliation #3** `h_eff = 3.0 mm` `2.373551×` Al hub crushing, `K-08 3×` determinism, `P-13 = 0`).
2. **Coverage, Mutation & Boundary Pass:** Both new modules achieve **`>= 92%` V8 line coverage** and **`>= 78%` local Stryker mutation score** with **`0` `RuntimeError`s**, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is `+0 B` vs Stage 0A (`<= Stage 0A`, max `484,500 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `7` allowlisted files (`packages/assembly/src/index.ts` & `stryker.config.json` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H23-T3`/`H23-T4` CERTIFIED PASS are recorded.
