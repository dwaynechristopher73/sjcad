# Session Handoff Report — `2026-11-25-wave-1-track-d`

- **Slice ID & Branch:** `AOT-MATH-1` (`feat/wave-1-track-d`, base `main` `7c8f811`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~48%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** `<recorded in commit & coordinator report>` (see commit on `feat/wave-1-track-d`)
- **North Star Alignment Check:** `PASS` (canonical IEEE-754 `mm` Z-up, 100% pure-TS headless domain packages with zero `occt-wasm`/DOM/`three`/`@sjcad/app` imports, zero external npm dependencies, zero fabricated unmeasured specs)

## 1. Completed Deliverables

### `@sjcad/leather` (`packages/leather/src/`, `packages/leather/tests/`)
- [`packages/leather/src/stitch-line.ts`](../../../packages/leather/src/stitch-line.ts) — Pure-TS 2D stitch-line generator (`OR-01`, `L-01`):
  - Cobra Class 4 machine SPI conversion (`3–22 spi`, exact `25.4 / spi`, `spiToPitchMm` / `pitchMmToSpi`, structured `LeatherMathError('SPI_OUT_OF_RANGE')` outside `[3, 22]`) and owner baseline/stepped presets (`MACHINE_SPI_PRESETS`: `heavy-belt-holster`, `dress-belt`, `thin-wallet`, `watch-strap`).
  - Hand pricking-iron pitches (`PRICKING_IRON_PITCHES_MM = [2.7, 3.0, 3.38, 3.85, 4.0, 5.0]`), hole punch contours (`french-slit` / `french-slant`, `diamond`, `round` with slant angle), exact analytic arc-length parameterization over open/closed polylines and line+arc segments (`sampleArcSegment`, `offsetStitchPath` inward edge-margin offsetting with collapse/inversion guards), and corner-anchored / center-out symmetric / uniform / fixed-pitch distribution modes (`generateStitchLine`).
- [`packages/leather/src/hide-library.ts`](../../../packages/leather/src/hide-library.ts) — Owner hide material & tannage library (`OR-13`):
  - Stocked owner tanneries (`OWNER_TANNERIES`: Horween, Wickett & Craig, Tasman, WYNY), `veg-tan` / `veg-retan`, `full-grain` / `top-grain`, exact `1 oz = 1/64 in = 0.396875 mm` (`ozToMm`, `mmToOz`), owner supplier tolerance bands (`computeThicknessBand`: `±0.5 oz / ±0.2 mm` split vs `±1.0 oz / ±0.4 mm` unsplit), laminated multi-layer stack calculator (`computeStackThicknessBand`), and neutral-axis gusset clearance helper (`computeGussetClearanceAllowance`).
  - **Zero-Fabrication Guard:** `stretchAlongBackbonePct`, `stretchAcrossBackbonePct`, and `wetMoldingStretchLimitPct` remain explicitly `undefined` with `measurementStatus: 'unmeasured'` across all built-in hide profiles.
- [`packages/leather/src/index.ts`](../../../packages/leather/src/index.ts) — Preserved all existing exports verbatim and re-exported `./stitch-line.js` & `./hide-library.js`.
- Tests: `packages/leather/tests/stitch-line.test.ts` (`6` tests incl. `L-01`), `packages/leather/tests/hide-library.test.ts` (`4` tests), plus existing `smoke.test.ts` (`3` tests) -> `13/13` passing (`90.00%` V8 lines / `100%` funcs).

### `@sjcad/horology` (`packages/horology/src/`, `packages/horology/tests/`)
- [`packages/horology/src/iso-286.ts`](../../../packages/horology/src/iso-286.ts) — Normative ISO 286-1 / ISO 286-2 Limits & Fits (`H-05`):
  - Full `IT5`–`IT18` standard tolerances across all 13 main steps `(0, 500]` mm (`getIso286DiameterStep`, `getIso286StandardToleranceUm`), hole class `H` (`H5`–`H18`), shaft classes `f`, `g`, `h`, `js`, `k`, `m`, `n`, `p`, and sub-stepped `s` (`getIso286ZoneLimits`, `evaluateIso286Fit` returning `µm`/`mm` deviations, min/max clearance & interference, and `clearance | transition | interference` classification).
  - Default horological friction-jewel press-fit helper (`computeFrictionJewelPressFit`: `holeDiameterMm = jewelOdMm - 0.01`, explicitly flagged `isDefaultRule: true` pending Seitz/NIHS-92-11 table).
  - Throws structured `HorologyMathError('ISO286_DIAMETER_OUT_OF_RANGE')` for `<= 0`, `> 500 mm`, or non-finite diameters.
- [`packages/horology/src/tolerance-stack.ts`](../../../packages/horology/src/tolerance-stack.ts) — Deterministic 1D linear tolerance stack-up analyzer (`H-04`):
  - Exact closed-form Worst-Case, RSS, Modified RSS (`k = 1.5` default), variance contribution %, and Process Capability (`Cp`, `Cpu`, `Cpl`, `Cpk`) against `LSL`/`USL` (`analyzeToleranceStack`), supporting `normal` (`processSigma`) and `uniform` distributions and safe zero-tolerance handling (`0` `NaN`).
- [`packages/horology/src/involute-gear.ts`](../../../packages/horology/src/involute-gear.ts) — ISO 53 / DIN 867 involute gear math (`H-01`–`H-03` foundation):
  - Exact `involute(alpha)` and Newton-Raphson `inverseInvolute(y)` (`<= 1e-12 rad`), `computeInvoluteGearGeometry` (`m = 0.05–10+ mm`, profile shift `x`, helical transverse projection, `z_min`/`x_min` undercut diagnostics), `analyzeInvoluteGearPair` (`alpha_w`, `a_w`, `epsilon_alpha`, radial clearance), and `sampleInvoluteFlank` / `evaluateInvolutePointAtRadius` (`<= 1e-5 mm` flank deviation across 50 radii at `m = 0.05–10 mm`). Unverified NIHS 20-02 ogival lookup tables intentionally omitted.
- [`packages/horology/src/index.ts`](../../../packages/horology/src/index.ts) — Preserved all existing exports verbatim and re-exported `./iso-286.js`, `./tolerance-stack.js`, & `./involute-gear.js`.
- Tests: `packages/horology/tests/iso-286.test.ts` (`4` tests incl. `H-05`), `packages/horology/tests/tolerance-stack.test.ts` (`3` tests incl. `H-04`), `packages/horology/tests/involute-gear.test.ts` (`4` tests incl. `H-01`), plus existing `smoke.test.ts` (`3` tests) -> `14/14` passing (`86.06%` V8 lines / `94.73%` funcs).

### `@sjcad/assembly` (`packages/assembly/src/`, `packages/assembly/tests/`)
- [`packages/assembly/src/se3.ts`](../../../packages/assembly/src/se3.ts) — Pure `Float64Array` `SO(3)` / `SE(3)` Lie algebra:
  - Singularity-safe `expSO3`, `logSO3` (Taylor expansion near `theta -> 0`, `atan2(sinTheta, cosTheta)` + symmetric rank-1 extraction near `theta -> pi`), closed-form `leftJacobianSO3` & half-angle `cot(theta/2)` `leftJacobianInverseSO3` (smooth at both `0` and `pi`), `expSE3`, `logSE3`, `composeSE3`, `invertSE3`, `transformPointSE3`, `transformVectorSE3`, `orthonormalizeSO3`, and right-perturbation numeric-vs-analytic `verifyJacobianSE3`.
- [`packages/assembly/src/mate-residuals.ts`](../../../packages/assembly/src/mate-residuals.ts) — Core rigid mate residuals & damped `SE(3)` LM solver (`A-02` foundation):
  - Exact geometric residuals & analytic right-perturbation Jacobians for all 10 core mates (`coincident`, `concentric`, `distance`, `angle`, `parallel`, `perpendicular`, `revolute`, `slider`, `cylindrical`, `rigid`) with hemisphere-safe minimal 2-row axis alignment (`2*sin(theta/2)` eliminating false `180°` local minima).
  - Pure-TS damped Levenberg-Marquardt solver (`solveAssemblyMates`) with right-multiplicative `SE(3)` manifold updates, Cholesky + Gaussian pivot fallback, cyclic-Jacobi SVD rank / DOF / redundancy analysis, and structured `'conflicting'` mate diagnostics with culprit IDs (`0` `NaN`).
- [`packages/assembly/src/index.ts`](../../../packages/assembly/src/index.ts) — Preserved all existing exports verbatim and re-exported `./se3.js` & `./mate-residuals.js`.
- Tests: `packages/assembly/tests/se3.test.ts` (`4` tests), `packages/assembly/tests/mate-residuals.test.ts` (`5` tests incl. `A-02`), plus existing `smoke.test.ts` (`3` tests) -> `12/12` passing (`90.11%` V8 lines / `93.18%` funcs).

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Layer 1 (Headless Verification Gate):**
  - Typecheck (`tsc --noEmit` across all `17` tsconfigs in all `7/7` workspace packages): `PASS` (`0` errors)
  - ESLint (`eslint . --max-warnings=0`): `PASS` (`0` errors, `0` warnings)
  - Vitest (`test:unit` across all `7/7` workspace packages): `PASS` (**`357` passed** [`+30` new tests], `0` failed, `0` skipped across `53` test files: `186` `@sjcad/kernel`, `3` `@sjcad/interchange`, `13` `@sjcad/leather`, `14` `@sjcad/horology`, `12` `@sjcad/assembly`, `3` `@sjcad/cam`, `126` `@sjcad/app`)
  - Architectural Boundary Guard (`packages/kernel/tests/boundaries.test.ts`): `PASS` (`5/5` passed)
  - Production Build (`vite build packages/app`): `PASS` (`built in 3.14s`)
  - `P-18` Static Brotli `q=11` Bundle Gate (`node scripts/check-bundle-size.mjs`): `PASS` (`262,693 B` JS `0.263 MB` [`+0 B` vs `main`] + `4,738,664 B` WASM `4.739 MB` = `5.001 MB`)
  - WASM Handle Leak Check (`getActiveShapeCount() === 0` in kernel suite): `PASS` (`0` leaks; Track D modules are 100% pure-TS with zero WASM allocations)
- **Layer 2 (Live Browser Playtest):** `N/A (headless pure-math Wave 1 track; packages/app untouched)`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending Coordinator PR creation & merge.

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADRs aligned:** ADR `006` (§3), ADR `007` (§2–§4), ADR `011` (`L-01`, `H-01`, `H-04`, `H-05`, `A-02`), ADR `012` (Wave 1 Disjoint File Ownership).
- **Numerical edge cases resolved during testing:**
  1. `logSO3` precision near `theta = pi - 1e-7`: switched angle recovery from `acos(0.5*(trace - 1))` to `atan2(0.5 * ||vee(R - R^T)||, 0.5*(trace - 1))`, eliminating catastrophic half-precision cancellation and tightening `expSE3(logSE3(T))` round-trip error from `~1e-9` to `< 1e-11` across `0`, `1e-9`, `pi - 1e-7`, and exact `pi`.
  2. Axis-alignment hemisphere lock (`180°` false zero): replaced raw `sin(theta)` projection `(ub · xa, ub · ya)` with the minimal 2-row half-angle residual `(s*ub · xa)/g, (s*ub · ya)/g` (`g = sqrt(0.5*(1 + s*ua·ub))`, norm `= 2*sin(theta/2)`), preserving exact rank 2 and exact analytic Jacobians while eliminating false `180°` local minima in LM convergence.

## 4. Remaining Work
- None for Track D (`AOT-MATH-1`). Ready for Coordinator `@verifier` audit and merge into `main`.

## 5. Recommendations for `@planner` / Wave Coordinator
- After Wave 1 merges, `M4.3` (leathercraft features), `M5.2` (assembly mate solver integration), and `M6.1`–`M6.2` (horology gears, ISO 286 fits & tolerance stacks) can import directly from `@sjcad/leather`, `@sjcad/horology`, and `@sjcad/assembly` with zero rework.
- Do not populate unmeasured leather stretch/wet-molding fields or NIHS 20-02 ogival lookup tables until owner `MEASUREMENT-KIT.md` Tests 3–4 and the Pre-`M6.1` FH Standards Spike complete.
