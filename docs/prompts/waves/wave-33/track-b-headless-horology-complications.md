# Wave 33 Phase 33A — Track B (`W33-HEADLESS-HOROLOGY-COMPLICATIONS`, `feat/wave-33-track-b`) — Headless Option D `@sjcad/horology` `HG-3` Mechanical Chronograph Column-Wheel, Horizontal/Vertical Clutch & Heart-Cam Zero-Reset Mechanics (`EQ-HORO-014`) & Calendar Jumper-Spring & Quickset Danger-Zone Mechanics (`EQ-HORO-015`, `18/18` IEEE-754 Fixtures + `3` Edge Checks + Hamilton Reconciliations `#1`–`#3`, Explicit `vitest.stryker.config.ts:12-22` `9 -> 11`, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 33A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 045](../../../decisions/045-wave-33-v1-22-architecture.md) §3 · [R36](../../../research/R36-wave-33-v1-22-scope.md) §3.2–§3.4, §4.1–§4.2, §5 · [A29](../../../analysis/A29-wave-33-p18-headroom-and-v1-22-metrology.md) §5 & Brief `H29-T3` / `H29-T5` · [WAVE-33-MANIFEST.md](./WAVE-33-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`horology`** (`1e-4 mm` B-Rep / `1e-6 mm` solver; canonical IEEE-754 `mm` Z-up, `N`, `N·mm` $\equiv \text{mN}\cdot\text{m}$, `MPa = N/mm²`, `mJ`, `g·mm²`, `rad/s`, `rad/s²`, `°`, `h`; `100%` pure TypeScript, `0` OCCT WASM imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18`, Zero-`TS2308` & Explicit `vitest.stryker.config.ts:12-22` Config Catch:**
  - `packages/horology/src/index.ts` and `packages/horology/stryker.config.json` are owned exclusively by Track C -> Track B exports ONLY from `packages/horology/src/complications/index.ts` -> **strictly `+0 B` App JS** in Track B!
  - **CRITICAL LIVE CONFIG CATCH:** Unlike `@sjcad/leather` (auto-glob), **`packages/horology/vitest.stryker.config.ts:12-22`** uses an **explicit `9`-file `include` array** (to exclude 12 OCCT-WASM 3D tests). Track B MUST append `'tests/complications/chronograph-mechanics.test.ts'` and `'tests/complications/calendar-jumper-quickset.test.ts'` (`9 -> 11`) so local and CI StrykerJS discover and execute both pure-TS suites!
  - **Zero-Duplication & Zero-`TS2308` Guard:** Import `STANDARD_GRAVITY_M_PER_S2` / `NMM_PER_GFMM` directly from `'../chronometry/mainspring-barrel.js'` and `Export2DDocument` / `computeDocumentBounds` / `ensurePolygonWinding` / `polygonToContour2D` / `exportToSvg` / `exportToDxf` directly from `'@sjcad/interchange'` (**do NOT re-export!**) -> empirically proven **`0` `TS2308` collisions** across all `59` new symbols (`27` + `32`) vs all `355` root-barreled (`414` total) and `368` all-src (`427` total) `@sjcad/horology` exports!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w33-track-b` on `feat/wave-33-track-b` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 7 files ONLY):**
  1. `packages/horology/src/complications/chronograph-mechanics.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-HORO-014`, `27` exports)*
  2. `packages/horology/src/complications/calendar-jumper-quickset.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-HORO-015`, `32` exports)*
  3. `packages/horology/src/complications/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  4. `packages/horology/vitest.stryker.config.ts` *(`L12-22`: append `'tests/complications/chronograph-mechanics.test.ts'` and `'tests/complications/calendar-jumper-quickset.test.ts'` `9 -> 11`!)*
  5. `packages/horology/tests/complications/chronograph-mechanics.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `packages/horology/tests/complications/calendar-jumper-quickset.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  7. `docs/handoffs/sessions/2026-12-16-wave-33-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/horology/src/index.ts` *(Track C ONLY!)*, `packages/horology/stryker.config.json` *(Track C ONLY!)*, all existing files under `packages/horology/src/`, `packages/leather/**` *(Track A owns `packages/leather/stryker.config.json`!)*, `packages/assembly/**`, `packages/cam/**`, `packages/kernel/**` *(Track A owns `w11-group-q-tools.test.ts` in Phase 33A!)*, `scripts/**` *(Track A owns `scripts/run-lint.mjs`!)*, `.github/workflows/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Based on the context above, deliver the complete pure-TS headless Option D `@sjcad/horology` mechanical chronograph & calendar complications engine (`complications/chronograph-mechanics.ts` `EQ-HORO-014` + `complications/calendar-jumper-quickset.ts` `EQ-HORO-015`) matching all `18/18` verified IEEE-754 fixtures (`BaseH1`, `BaseH1-vert`, `Trap H13a/b`, `Trap H14a`, `Trap H14b-slip/lift`, `Trap H15a/b`, `BaseH2`, `BaseH2-snail`, `Trap H16a/b`, `Trap H17a/b/c`, `Trap H18a/b`) and `3` edge checks (`Edge-OwnerMeasured`, `Edge-ExternalStar`, `Edge-FullHeartLock`) to `<= 1e-6`, satisfying ALL code-level binding Hamilton Reconciliations (`#1`–`#3` from `A29` §5.3), 1:1 `horology` SVG/AC1015 DXF schematics (`14.8000 × 5.6000 mm` & `26.0500 × 26.0500 mm` `<= 1e-4 mm`, `auditDxf` `0` errors), `>= 92%` V8 line coverage, **`>= 80%` local Stryker mutation kill rate** with `0` `RuntimeError`s on BOTH modules, `K-08 3×` byte-identical LF-only zero-timestamp Markdown/JSON/SVG/DXF determinism, `P-13 = 0`, and strictly `+0 B` App JS.

## Technical Specification

Follow the exact exported types, constants, functions, validation guards, 2D schematic schemas, and governing physics in `R36` §3.2–§3.4 & §4.1–§4.2, strictly enforcing Binding Hamilton Reconciliations `#1`–`#3` (`A29` §5.3):

1. **Module 1 — `packages/horology/src/complications/chronograph-mechanics.ts` (`<= 520 LOC`, `EQ-HORO-014`, `27` Exports):**
   - Export all `27` zero-`TS2308` symbols from `R36` §3.2 (`HorologyComplicationsErrorCode`, `HorologyComplicationsError extends RangeError`, `ComplicationsSourceTag`, `ChronographClutchKind`, `ColumnWheelStatus`, `ChronographClutchStatus`, `HeartCamResetStatus`, `ChronographArchetypeId`, `ChronographFrictionPairId`, `ChronographFrictionPairSpec`, `CHRONOGRAPH_FRICTION_CATALOG`, `ColumnWheelInput`, `ColumnWheelResult`, `HorizontalClutchInput`, `VerticalClutchInput`, `ChronographClutchResult`, `HeartCamResetInput`, `HeartCamResetResult`, `ChronographMechanicsInput`, `ChronographMechanicsResult`, `evaluateColumnWheelIndexing()`, `evaluateChronographClutch()`, `evaluateHeartCamZeroReset()`, `evaluateChronographMechanics()`, `buildChronographSchematic2D()`, `renderChronographMarkdown()`, `serializeChronographJson()`).
   - **Binding Hamilton Reconciliations `#1` & `#3` (Mandatory):**
     - `evaluateHeartCamZeroReset`: when `selfLockAtNose || handInertialTorqueNmm <= 0`, MUST return `handPipeSlipSafetyFactor: null` (zero `Infinity` in JSON!); when `alphaMaxRad <= phiRad` (full-perimeter self-lock, `thetaLock = 0°`), MUST clamp `maxRestoringTorqueNmm = 0`.
     - `evaluateChronographClutch` (`'horizontal-lateral'`): when `tangentialBacklashMm <= 0` (`'horizontal-overdeep-bind-fail'`), zero `backlashAngleDeg = stutterJumpDeg = stutterJumpSec = 0` while preserving signed `tangentialBacklashMm`.
     - Structure `CHRONOGRAPH_FRICTION_CATALOG` as a clean zero-init-deref `Object.freeze(...)` lookup table (`sourceTag: 'reference-default'`, flipping strictly to `'owner-measured'` on any friction override; forward-ready for Wave 34 `W34-R1a`).
     - `buildChronographSchematic2D`: emit CCW column-wheel crown + 72-sample symmetrical Archimedean heart cam + construction circles/lines keeping all contours within `[-2.80, +12.00] × [-2.80, +2.80]` (`BaseH1` exact **`14.8000 × 5.6000 mm` `<= 1e-4 mm`**).
   - **Verified `<= 1e-6` Fixtures (`R36` §5.1, `A29` §5.2):**
     - **`BaseH1`:** `Zr=16`, `c_slot=0.4149555922`, `tau_det=2.850909091`, `F_push=4.697860963`, `SF_det=3.563636364`; `a_set=7.21`, `j_t=0.01927940469`, `stutter=1.176157130°` (`0.1960261883 s`), `drain=0.09259259259`; `a=0.4774648293`, `aMax=23.46368500°`, `aMin=10.40587391°`, `tau_min=0.3203149696`, `Fh_min=0.3746312580`, `SF_rst=4.003937120`, `w_imp=856.3313728`, `tau_hand=0.1926745589`, `SF_hand=6.228118580`, `passed: true` (`14.8000 × 5.6000 mm`).
     - **`BaseH1-vert`:** `Reff_uw=2.0`, `Reff_up=2.06`, `tau_slip_s=0.168`, `tau_slip_d=0.12`, `SF_slip=4.2`, `c_disc=0.05`, `stutter=0°` (`0 s`), `drain=0.08333333333`, `passed: true`.
     - **`Trap H13a`:** `c_slot=-0.01504440785 < 0.05`, `cw='column-slot-jam-fail'`, `passed: false`.
     - **`Trap H13b`:** `gamma_eff=92.03624347° >= 85°`, `ratchetSelfLocked=true`, `detentTorqueNmm=null`, `pusherActuationForceN=null`, `cw='ratchet-self-lock-fail'`, `passed: false`.
     - **`Trap H14a`:** `j_t=0.05567642811`, `stutter=4.636117875°` (`0.7726863125 s`), `cl='horizontal-stutter-fail'`, `passed: false`.
     - **`Trap H14b-slip`:** `SF_slip=1.4 < 2.0`, `cl='vertical-slip-fail'`, `passed: false`.
     - **`Trap H14b-lift`:** `c_disc=0.010 < 0.020`, `cl='vertical-lift-drag-fail'`, `passed: false`.
     - **`Trap H15a`:** `aMin=10.40587391° <= phi=12.40741853°`, `thetaLock=128.4353614°`, `tau_min=0`, `Fh_min=null`, `SF_hand=null`, `hc='heart-cam-self-lock-fail'`, `passed: false`.
     - **`Trap H15b`:** `E_imp=3.303205806`, `w_imp=1239.505867`, `a_stop=1239505.867`, `tau_hand=2.231110560`, `SF_hand=0.2241036410 < 1.5`, `hc='hand-pipe-slip-fail'`, `passed: false`.

2. **Module 2 — `packages/horology/src/complications/calendar-jumper-quickset.ts` (`<= 520 LOC`, `EQ-HORO-015`, `32` Exports):**
   - Export all `32` zero-`TS2308` symbols from `R36` §3.2 (`CalendarSpringAlloyId`, `CalendarSpringAlloySpec`, `CALENDAR_SPRING_ALLOY_CATALOG`, `DateRingToothSide`, `CalendarDriveKind`, `JumperSpringStatus`, `QuicksetWindowStatus`, `CalendarTorqueBudgetStatus`, `HorologyComplicationsWorkbenchMode`, `ComplicationsWorkbenchPresetId`, `DateRingJumperInput`, `DateRingJumperResult`, `QuicksetDangerZoneInput`, `QuicksetDangerZoneResult`, `CalendarTorqueBudgetInput`, `CalendarTorqueBudgetResult`, `CalendarJumperQuicksetInput`, `CalendarJumperQuicksetResult`, `HorologyComplicationsWorkbenchInput`, `HorologyComplicationsWorkbenchResult`, `COMPLICATIONS_WORKBENCH_PRESETS`, `computeTaperedBeamComplianceFactor()`, `evaluateDateRingJumperSpring()`, `evaluateQuicksetDangerZone()`, `evaluateCalendarTorqueBudget()`, `evaluateCalendarJumperQuickset()`, `buildCalendarSchematic2D()`, `buildHorologyComplicationsWorkbench()`, `renderCalendarJumperMarkdown()`, `serializeCalendarJumperJson()`, `renderHorologyComplicationsWorkbenchMarkdown()`, `serializeHorologyComplicationsWorkbenchJson()`).
   - **Binding Hamilton Reconciliations `#2` & `#3` (Mandatory):**
     - `computeTaperedBeamComplianceFactor(taperRatio)`: lock the 5-term Taylor series $1 + \frac{3}{4}\alpha + \frac{3}{5}\alpha^2 + \frac{1}{2}\alpha^3 + \frac{3}{7}\alpha^4$ ($\alpha = 1 - \lambda_t$) for $|\alpha| < 10^{-3}$ (proving `<= 1e-12` accuracy at $\lambda_t = 0.999998$, bit-identical at $\lambda_t = 0.50$ and `1.00`).
     - `evaluateDateRingJumperSpring`: enforce BOTH forward AND reverse flank self-lock throws (`forwardFlankAngleDeg + atan(muJ)*180/PI >= 88.0` OR `reverseFlankAngleDeg + atan(muJ)*180/PI >= 88.0`).
     - `evaluateQuicksetDangerZone`: clamp `cosPsi` to `[-1, 1]` before `Math.acos`, zero `halfEngagementArcDeg = totalFingerEngagementArcDeg = 0` when `radialPenetrationMm <= 0`, cap `dangerZoneTotalHours = Math.min(24, dtPre + dtPost)`, and compute `tStart = ((24 - dtPre) % 24 + 24) % 24`.
     - Structure `CALENDAR_SPRING_ALLOY_CATALOG` as a clean zero-init-deref `Object.freeze(...)` lookup table (`sourceTag: 'reference-default'`, flipping strictly to `'owner-measured'` on any modulus/yield/endurance override; forward-ready for Wave 34 `W34-R1a`).
     - `buildCalendarSchematic2D`: place the uniform/tapered cantilever jumper blade contour strictly **inside** `R_outer = R_root + 1.20 = 13.0250 mm` (`BaseH2` exact **`26.0500 × 26.0500 mm` `<= 1e-4 mm`**) + exact 24-hour quickset danger-zone sector arc; emit combined `Export2DDocument` + `exportToSvg` + `exportToDxf({ version: 'AC1015' })` (`auditDxf` `0` errors) + `K-08 3×` LF-only Markdown/JSON across all `3` modes (`chronograph-only`, `calendar-only`, `full-complications-workbench`).
   - **Verified `<= 1e-6` Fixtures (`R36` §5.1, `A29` §5.2):**
     - **`BaseH2`:** `p_d=2.330859066`, `w_val=1.030859066`, `k_s=0.1007846365`, `F_peak=0.07760417010`, `tau_jump=1.135842853`, `sig_max=467.7037037`, `SF_y=3.527874564`, `SF_f=2.341778806`; `pen=0.525`, `c_root=0.125`, `halfEng=36.62019749°`, `DZ=[20.83828512, 3.161714882]` (`6.323429764 h`); `tau24_bud=3.616704`, `tau24_req=0.4930728519`, `SF_trq=7.335029673`, `passed: true` (`26.0500 × 26.0500 mm`).
     - **`BaseH2-snail`:** `DZ=[17.5, 1.5]` (`8.0 h`), `E_jump=0.07085498916 mJ`, `tau24_req=0.1202871655`, `SF_trq=30.06724769`, `passed: true`.
     - **`Trap H16a`:** `sig_max=1209.6`, `SF_y=0.3968253968 < 1.25`, `j='jumper-yield-fail'`, `passed: false`.
     - **`Trap H16b`:** `C_taper=1.635532333`, `SF_y=2.126280536 >= 1.25`, `SF_f=1.024408445 < 1.10`, `j='jumper-fatigue-fail'`, `passed: false`.
     - **`Trap H17a`:** `inDangerZone=true`, `q='danger-zone-jam-fail'`, `passed: false`.
     - **`Trap H17b`:** `inDangerZone=true`, `q='danger-zone-clutch-slip-warn'`, **`passed: true`**.
     - **`Trap H17c`:** `pen=0.645`, `c_root=0.005 < 0.05`, `q='finger-root-bottoming-fail'`, `passed: false`.
     - **`Trap H18a`:** `tau_jump=7.838154192`, `tau24_bud=1.0850112`, `tau24_req=3.366629294`, `SF_trq=0.3222841321 < 1.0`, `t='midnight-torque-stall-fail'`, `passed: false`.
     - **`Trap H18b`:** `DZ=[21.5, 1.5]` (`4.0 h`), `E_jump=0.5056618903 mJ`, `tau24_req=2.575314860`, `SF_trq=0.3510933805 < 1.0`, `t='midnight-torque-stall-fail'`, `passed: false`.
     - **`Edge-OwnerMeasured`, `Edge-ExternalStar`, `Edge-FullHeartLock`:** Verify all `3` edge invariants (`4/4` `'owner-measured'` flips; external star `pen=0.45`, `c_root=0.15`, `halfEng=22.12110152°`, `DZ=[21.78979779, 2.210202209]`; full heart lock `thetaLock=0°`, `tau_max=tau_min=0`, `SF_hand=null`).

3. **Subfolder Barrel & Explicit Stryker Vitest Config (`+0 B` App JS):**
   - Export cleanly from `packages/horology/src/complications/index.ts`; append `'tests/complications/chronograph-mechanics.test.ts'` & `'tests/complications/calendar-jumper-quickset.test.ts'` to `packages/horology/vitest.stryker.config.ts:12-22` (`9 -> 11`); leave `packages/horology/src/index.ts` and `packages/horology/stryker.config.json` untouched!

## Non-Goals

- Do not touch `packages/horology/src/index.ts`, `packages/horology/stryker.config.json`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**`.
- Do not import OCCT WASM, Three.js, DOM, or browser APIs anywhere in `packages/horology/src/complications/**` or `packages/horology/tests/complications/**`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-16-wave-33-track-b.md`:

```bash
npx vitest run packages/horology/tests/complications/chronograph-mechanics.test.ts packages/horology/tests/complications/calendar-jumper-quickset.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run test:coverage  # verify >= 92% V8 line coverage on both new modules
# Run local Stryker against BOTH new modules (explicitly registered in packages/horology/vitest.stryker.config.ts:12-22!)
# Confirm >= 80% mutation kill rate & 0 RuntimeErrors on EACH module:
npx --workspace=@sjcad/horology stryker run --mutate "src/complications/chronograph-mechanics.ts" --concurrency 4
npx --workspace=@sjcad/horology stryker run --mutate "src/complications/calendar-jumper-quickset.ts" --concurrency 4
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H29-T3` + `H29-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H29-T3` + `H29-T5`):** Both pure-TS test suites pass `100%` proving `EQ-HORO-014` (`BaseH1`, `BaseH1-vert`, `Trap H13a/b`, `Trap H14a`, `Trap H14b-slip/lift`, `Trap H15a/b`, Reconciliation #1 guards, all singularity throws, CCW `14.8000 × 5.6000 mm` schematic) and `EQ-HORO-015` (`BaseH2`, `BaseH2-snail`, `Trap H16a/b`, `Trap H17a/b/c` [`H17b` `passed: true`], `Trap H18a/b`, `3` edge checks, Reconciliation #2 `C_taper` Taylor `<= 1e-12` at $\lambda = 0.999998$ / reverse-flank `>= 88°` throw / `Math.acos` clamp, `26.0500 × 26.0500 mm` schematic with jumper inside `R_outer`, 1:1 SVG/AC1015 DXF `auditDxf` `0` errors `<= 1e-4 mm`, `'owner-measured'` overrides, `K-08 3×` LF-only determinism across all `3` modes, `P-13 = 0`) to `<= 1e-6`.
2. **Coverage, Mutation & Boundary Pass:** Both new modules (`<= 520 LOC` each) achieve **`>= 92%` V8 line coverage** and **`>= 80%` local Stryker mutation score** with **`0` `RuntimeError`s**, `packages/horology/vitest.stryker.config.ts:12-22` includes all `11` pure-TS test files, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is strictly `+0 B` vs Stage 0A (`<= Stage 0A`, max `484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `7` allowlisted files (`packages/horology/src/index.ts` and `stryker.config.json` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H29-T3`/`H29-T5` CERTIFIED PASS are recorded.
