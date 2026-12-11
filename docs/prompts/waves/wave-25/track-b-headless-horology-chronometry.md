# Wave 25 Phase 25A — Track B (`W25-HEADLESS-HOROLOGY-CHRONOMETRY`, `feat/wave-25-track-b`) — Headless Option B Horology Mainspring Barrel (`EQ-HORO-010`) & Balance-Hairspring Isochronism, Exact Bessel `J_1` Poise, Timegrapher/Escapement & ISO 3159 / COSC Engine (`EQ-HORO-011`, `Trap H1`–`H6`, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 25A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 037](../../../decisions/037-wave-25-v1-14-architecture.md) §3 · [R28](../../../research/R28-wave-25-v1-14-scope.md) §3.2–§3.3, §4.1–§4.2, §5 · [A21](../../../analysis/A21-wave-25-p18-headroom-and-v1-14-metrology.md) §4 & Brief `H21-T3` / `H21-T4` · [WAVE-25-MANIFEST.md](./WAVE-25-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`horology`** (`1e-4 mm` B-Rep / `1e-6 mm` solver; canonical IEEE-754 `mm` Z-up; `100%` pure TypeScript, `0` OCCT WASM imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18` & Zero-`TS2308` Seam Isolation:** Because `packages/horology/src/index.ts` is owned exclusively by Track C, Track B exports ONLY from `packages/horology/src/chronometry/index.ts` -> **strictly `+0 B` App JS** in Track B! Use `MainspringBarrelChronometryInput` / `MainspringBarrelAnalysis` to guarantee zero `TS2308` collision with existing `packages/horology/src/horology-parts/movement-parts.ts:23` (`MainspringBarrelParams`).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w25-track-b` on `feat/wave-25-track-b` off post-Stage-0A `main` (never read or modify `/home/dac/projects/sjcad`).
- **Writable Allowlist (EXACT — 7 files ONLY):**
  1. `packages/horology/src/chronometry/mainspring-barrel.ts` *(`[NEW]`)*
  2. `packages/horology/src/chronometry/balance-escapement-chronometry.ts` *(`[NEW]`)*
  3. `packages/horology/src/chronometry/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  4. `packages/horology/tests/mainspring-barrel.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  5. `packages/horology/tests/balance-escapement-chronometry.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `packages/horology/vitest.stryker.config.ts` *(`L12-18`: append `'tests/mainspring-barrel.test.ts'` and `'tests/balance-escapement-chronometry.test.ts'` ONLY)*
  7. `docs/handoffs/sessions/<YYYY-MM-DD>-wave-25-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/horology/src/index.ts` *(Track C ONLY!)*, `packages/horology/stryker.config.json` *(Track C ONLY!)*, `packages/horology/src/{kinematics,horology-parts}/**`, `packages/cam/**`, `packages/kernel/**`, `scripts/**`, `.github/workflows/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Deliver the complete, pure-TS headless Option B Horology Chronometry engine (`mainspring-barrel.ts` `EQ-HORO-010` + `balance-escapement-chronometry.ts` `EQ-HORO-011`) satisfying every physical metrology trap (`Trap H1`–`Trap H6`), `>= 92%` V8 line coverage, `>= 75%` local Stryker mutation kill rate with `0` `RuntimeError`s on both modules, `K-08 3×` byte-identical output determinism, `P-13 = 0`, and `+0 B` App JS.

## Technical Specification

Follow the exact exported types, functions, and mathematical definitions in `R28` §3.2–§3.3 & §4.1–§4.2, reconciled with `A21` §4 (`Trap H1`–`Trap H6`):

1. **Module 1 — `packages/horology/src/chronometry/mainspring-barrel.ts` (`EQ-HORO-010`, `Trap H1`, `Trap H6`):**
   - Export `ChronometryErrorCode`, `HorologyChronometryError extends RangeError`, `ChronometrySourceTag` (`'reference-default' | 'owner-measured'`), `MainspringAlloyId` (`'nivaflex-45-5' | 'carbon-c1095' | 'elgiloy'`), `MainspringBridleKind` (`'fixed-bridle' | 'slipping-bridle'`), `CaliberChronometryPresetId` (covering `HG-3` `18,000 vph`, `wrist-28k8` `28,800 vph`, `hg3-28k8-highbeat` `28,800 vph`, `21,600 vph`, `36,000 vph`), `MainspringAlloySpec`, `MAINSPRING_ALLOY_CATALOG` (all tagged `sourceTag: 'reference-default'` with `TODO-OWNER` note for unmeasured shop coil-wall friction), `STANDARD_GRAVITY_M_PER_S2 = 9.80665`, `NMM_PER_GFMM`, `GFMM_PER_NMM`, `MJ_PER_NMM = 1.0`, `GoingTrainPowerInput`, `MainspringBarrelChronometryInput`, `MainspringTorqueSample`, `MainspringBarrelAnalysis`, `computeGoingTrainPowerSummary()`, and `analyzeMainspringBarrel()`.
   - **Physics & `Trap H1` Compliance:**
     - Classical `1/3` arbor rule (`d_a / D_b` optimal `1/3`, window `[0.30, 0.36]`), `50%` equal-area annular occupancy (`L_opt = pi*(R_b^2 - R_a^2)/(2*e)`, `N_opt = (sqrt(2*(R_b^2 + R_a^2)) - (R_b + R_a))/(2*e)`), and strict radial/axial clearance rejection (`h > H_b - 0.05` or overlapping coils throws `HorologyChronometryError`).
     - Neutral-axis bending stress `sigma_max = E * e / (2 * R_min)` with `R_min = d_a/2 + e/2` (supporting pre-curved inner-coil radius `R_0 > 0`: `E * e / 2 * |1/R_min - 1/R_0|`) in `MPa`/`mm` (`E [MPa] = 1000 * E [GPa]`, zero `1000×` unit errors!), exact `1 N·mm === 1 mN·m === 1 mJ === 1e-3 N·m` torque/energy parity, plastic yield refusal/flag (`SF < 1.0`, e.g., `carbon-c1095` thick blade on undersized arbor), and fixed-bridle vs slipping-bridle torque-curve cap behavior.
     - `HG-3` power reserve cross-check matching `hg3-movement.ts` (`80/12 = 6.6667 h/turn`; `>= 42.0 h` pass/fail boundary; `HG-3` `18,000 vph` `>= 46 h` & `28,800 vph` presets `>= 42 h`).
2. **Module 2 — `packages/horology/src/chronometry/balance-escapement-chronometry.ts` (`EQ-HORO-011`, `Trap H2`–`Trap H6`):**
   - Export `HairspringAlloyId` (`'nivarox-1' | 'elinvar' | 'silicon-sio2'`), `HairspringCurveKind` (`'phillips-overcoil' | 'flat-hairspring'`), `CoscPositionId` (`'DU' | 'DD' | 'CU' | 'CD' | 'CL' | 'CR'`), `HairspringAlloySpec`, `HAIRSPRING_ALLOY_CATALOG` (`sourceTag: 'reference-default'`), `BalanceHairspringInput`, `PoiseErrorSample`, `BalanceOscillatorAnalysis`, `TimegrapherDiagnosticInput`, `EscapementChronometryAudit`, `CoscPositionRate`, `CoscThermalRatePoint`, `CoscChronometerAudit`, `ChronometryWorkbenchInput`, `ChronometryWorkbenchReport`, `besselJ1()`, `balanceInertiaGmm2ToKgM2()` (`* 1e-9`), `hairspringStiffnessNmmToNm()` (`* 1e-3`), `analyzeBalanceHairspringOscillator()`, `evaluatePoiseErrorCurve()`, `evaluateEscapementAndTimegrapher()`, `evaluateIso3159CoscAudit()`, `evaluateHorologyChronometryWorkbench()`, `renderChronometryTimingSheetMarkdown()`, and `serializeChronometryReportJson()`.
   - **Physics & `Trap H2`–`Trap H6` Compliance:**
     - **Inertia & Stiffness (`Trap H2`):** `k_theta = E * b * h^3 / (12 * L)` (`N·mm/rad`), `f_0 = (1/(2*pi)) * sqrt(k_theta / I)` with exact `1 N·mm === 1e6 g·mm²/s² === 1e9 mg·mm²/s²` (`1 g·mm² === 1,000 mg·mm² === 1e-9 kg·m²`), `VPH = 7200 * f_0` (`<= 1e-6` relative parity across `18,000` / `21,600` / `28,800` / `36,000 vph`); reject swapped `b`/`h` (`h >= b`) with `HorologyChronometryError`.
     - **Bessel `J_1` Poise Null & Isochronism (`Trap H3`):** Exact IEEE-754 `besselJ1(x)` (series/Chebyshev/asymptotic) proving `|besselJ1(3.8317059702075125)| <= 1e-14`, poise null at `219.540580°` (`|Delta R| <= 1e-9 s/day`), strict sign reversal (`+` at `180°`, `-` at `270°` & `300°`), and Phillips terminal-curve vs flat-hairspring isochronism differential (`<= 1e-4 s/day`).
     - **Timegrapher Lift-Angle, Beat-Error & Escapement (`Trap H4`):** Directly compose `analyzeSwissLeverEscapement()` from `../kinematics/escapements.js` (`15T` `12.0°` half-cycle, `hasPositiveDrawOnBothStones`, `delta_draw > arctan(mu)`, `palletForkLiftAngleDeg ≈ 10.5°` distinct from `balanceLiftAngleDeg` `48°–54°`), compute beat error (`ms`, workshop pass `<= 0.5 ms`, warn `> 0.8 ms`, reject `>= T/2`), AND expose acoustic lift-angle sensitivity `theta_indicated = (alpha_L / 2) / sin(pi * f_0 * t_i)` proving `49° -> 52°` at `270°` inflates indicated amplitude to `286.531°` (`+16.531°`, `+6.12%`).
     - **ISO 3159 / COSC Screening (`Trap H5` + `Trap H6`):** Enforce all `7` criteria for **BOTH Category 1 (`Ø > 20 mm` or area `> 314 mm²`) AND Category 2 (`Ø <= 20 mm` & area `<= 314 mm²`)**, strictly distinguishing signed intervals (`[-4,+6]`, `[-6,+8]`, `[-5,+5]` / Cat 2 `[-5,+8]`, `[-8,+10]`, `[-6,+6]`) from unsigned magnitudes (`<= 2.0`, `<= 5.0`, `<= 10.0`, `<= 0.6` / Cat 2 `<= 3.4`, `<= 7.0`, `<= 15.0`, `<= 0.7`), carrying `sourceTag: 'reference-default'` and explicit non-accreditation engineering disclaimer.
     - **`K-08 3×` Determinism:** `renderChronometryTimingSheetMarkdown()` and `serializeChronometryReportJson()` produce byte-identical output across 3 consecutive calls.
3. **Subfolder Barrel & Stryker Test Config:**
   - Export all public symbols cleanly from `packages/horology/src/chronometry/index.ts`.
   - Append `'tests/mainspring-barrel.test.ts'` and `'tests/balance-escapement-chronometry.test.ts'` to `packages/horology/vitest.stryker.config.ts:12-18` (do **not** touch `packages/horology/src/index.ts` or `packages/horology/stryker.config.json`!).

## Non-Goals

- Do not touch `packages/horology/src/index.ts`, `packages/horology/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**` (all owned by Track C).
- Do not import OCCT WASM, Three.js, DOM, or browser APIs anywhere in `packages/horology/src/chronometry/**` or its two test files.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-25-track-b.md`:

```bash
npx vitest run packages/horology/tests/mainspring-barrel.test.ts packages/horology/tests/balance-escapement-chronometry.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
# Verify >= 92% V8 line coverage on both new modules:
npm run test:coverage
# Run local Stryker against src/chronometry/mainspring-barrel.ts and src/chronometry/balance-escapement-chronometry.ts
# Confirm >= 75% mutation kill rate & 0 RuntimeErrors on EACH module:
npx --workspace=@sjcad/horology stryker run --mutate "src/chronometry/mainspring-barrel.ts" --concurrency 4
npx --workspace=@sjcad/horology stryker run --mutate "src/chronometry/balance-escapement-chronometry.ts" --concurrency 4
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,500 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H21-T3` + `H21-T4`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H21-T3` + `H21-T4`):** Both pure-TS test suites pass `100%` proving `EQ-HORO-010` (`Trap H1`, `Trap H6`, `HG-3` `46.67+ h` & `28.8k >= 42 h`) and `EQ-HORO-011` (`Trap H2`–`Trap H6`, `besselJ1` `219.540580°` null & sign flip, `49° -> 52°` lift-angle `286.531°` sensitivity, `analyzeSwissLeverEscapement()` composition, Cat 1 & Cat 2 all-7 ISO 3159 / COSC boundary flips, `K-08 3×` byte determinism, `P-13 = 0`).
2. **Coverage, Mutation & Boundary Pass:** Both new modules achieve **`>= 92%` V8 line coverage** and **`>= 75%` local Stryker mutation score** with **`0` `RuntimeError`s**, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is `+0 B` vs Stage 0A (`<= Stage 0A`, max `484,500 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `7` allowlisted files (`packages/horology/src/index.ts` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H21-T3`/`H21-T4` CERTIFIED PASS are recorded.
