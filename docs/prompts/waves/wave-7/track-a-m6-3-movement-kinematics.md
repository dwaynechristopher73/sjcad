# Wave 7 — Track A (`M6.3-MOVEMENT-KINEMATICS`): Driven Multi-Stage Gear-Train Kinematics (`A-08`), Escapements, 48-Month Perpetual Calendar & `HG-3` Hand-Wound Movement

## Context
Read these repository files before writing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter: canonical IEEE-754 `mm`/`rad`, right-handed Z-up, `horology` profile `brepTol = 1e-4 mm` / `solverTol = 1e-6 mm`, strict headless separation — zero Three.js/DOM/browser-storage/`occt-wasm` imports in `@sjcad/horology`)*
- `docs/architecture/OWNER-INPUTS.md` *(§3.6 `0.010 mm` jewel defaults, §4 FH standards & zero-licensed-table rule, §5.3 clean-room `HG-3` ETA 6497-1 envelope yardstick, §6 out-of-git OM10 `CC BY-SA 3.0` & Marco Lang rules)*
- `docs/research/R10-m6-3-kinematics-w7-ui-horology-and-m7-1-cam-prep.md` *(§2.1–§2.7 exact TypeScript contracts, `angularTolRad: 1e-11` / `internalStopTol: 1e-13` + DAG predictor finding, Swiss lever / co-axial / detent equations, 48-month calendar `CamProfileSpec`, `HG-3` 4-stage train blueprint, Probe 1 metrics)*
- `docs/analysis/A3-wave-7-bundle-strategy-kinematics-and-cam-readiness.md` *(§3.1–§3.2 CI 2-core V8 timeout budget: `12`-step/stage BSpline split across `45_000 ms` `it(...)` blocks and strict ban on `distanceBetween` in loops, §4.1 `HG-3` shop boundaries & OM10 marking rule)*
- `docs/decisions/017-m6-3-kinematics-m7-1-cam-and-wave-7-architecture.md` & `docs/prompts/waves/wave-7/WAVE-7-MANIFEST.md`
- Verified already-merged read-only seams on `main` (post `chore/wave-7-seam-prep`):
  - `packages/assembly/src/index.ts`: `AssemblyDocument`, `solveAssemblyMatesV2` *(with Seam Prep `!body.grounded` warm-start fix!)*, `evaluateCamLiftLaw`, `unwrapAngleRad`, `applySolvedPosesToAssembly`, `checkAssemblyInterference`, `extractAssemblyBom`, `computeAssemblyMassProperties`, `createSE3`, `eulerXYZToRotationMatrix`, `identityMat3`
  - `packages/horology/src/index.ts` *(read-only during Wave 7!)*: `analyzeWatchGearPairDepthing`, `computeWatchPinionMeshingPhaseRad`, `buildWatchGear3D`, `verifyWatchGearPairMeshCycle`, `buildMainspringBarrel`, `buildWatchArbor`, `buildWatchPlateOrBridge`, `evaluateJewelBearingFit`, `buildFrictionJewelSolid`, `buildWatchMicroScrewSolid`, `validateSteadyPinPattern`, `toPlateScrewHoleSpec`, `analyze3DToleranceStack`, `analyzeVda4955SubThresholdFeatures`, `HorologyMathError`
  - `packages/interchange/src/index.ts`: `exportAssemblyToXcafStep`, `createManufacturingSetupSheet`, `renderSetupSheetMarkdown`, `serializeSetupSheetJson`
  - `packages/kernel/src/port/brep-kernel.ts`: `PlanarCurve2DSegment`, `createPlanarFaceFromCurveLoops`, `extrudeShape`, `locateShape`, `measureOverlapVolume`, `isValidShape`, `getShapeMaxTolerances`, `importXcafStep`, `getActiveShapeCount`, `getWasmShapeCount`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-7-track-a` (`workspace: "share"` or `../sjcad-wave-7-track-a`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Context Budget:** Target `54–64%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-7-track-a.md`).
- **Owned Allowlist (only create/edit these paths):**
  - `packages/horology/src/kinematics/gear-train-kinematics.ts` *(new)*
  - `packages/horology/src/kinematics/escapements.ts` *(new)*
  - `packages/horology/src/kinematics/perpetual-calendar.ts` *(new)*
  - `packages/horology/src/kinematics/hg3-movement.ts` *(new)*
  - `packages/horology/src/kinematics/external-movement-specimens.ts` *(new)*
  - `packages/horology/tests/m6-3-*.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-7-track-a.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks B/C — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/horology/src/index.ts` *(Coordinator wires re-exports in `chore/wave-7-close`; tests import directly from `../src/kinematics/*.js`)*
  - `packages/horology/src/{involute-gear,iso-286,tolerance-stack}.ts`, `packages/horology/src/{gears,horology-parts,quality,jewels}/**`, `packages/horology/{package.json,tsconfig*.json,vitest.config.ts}`
  - `packages/{kernel,assembly,interchange,leather,cam,app}/**`
  - `docs/handson/**`, `wasm/**`, root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture, empirical findings, and ownership boundaries above, deliver the complete headless `M6.3` Movement Kinematics, Escapement, Perpetual Calendar, and Clean-Room `HG-3` Hand-Wound Movement Suite inside `packages/horology/src/kinematics/**` — closing **`A-08 <= 1e-9`** (multi-stage going train) and **`<= 1e-6 mm`** (48-month perpetual calendar cam), shipping valid 3D B-Rep geometry and impulse/lock/drop/draw kinematics for all three `EscapementKind` architectures, closing clean-room **`HG-3`** with CI-safe direct `Common(fuzzy=0)` sweeps and AP242/`H-06`/`H-07` handoff, and providing license-hygienic out-of-git OM10/ML01 local verification (`P-13 = 0`, `+0 B` App JS).

## Technical Specification

1. **Driven `N`-Stage Gear-Train Kinematics (`packages/horology/src/kinematics/gear-train-kinematics.ts`):**
   - Implement the `R10` §2.2 interfaces (`GearTrainStageSpec`, `GearTrainKinematicsSpec`, `GearTrainStepSnapshot`, `GearTrainKinematicReport`) and `simulateGearTrainKinematics(spec, options)` driving `@sjcad/assembly` `solveAssemblyMatesV2()` (`revolute` + `gear_ratio`).
   - To prevent stage-1 residual amplification on high-ratio (`4,000:1`) trains (`R10` Probe 1B), pass **`angularTolRad: 1e-11, linearTolMm: 1e-9, internalStopTol: 1e-13`**, seed each step via an analytic DAG predictor (`theta_k = phase_k + prod(ratio_i) * theta_0`), and defensively pass only free-body poses in `warmStartState.poses` (`maxRatioRelativeError <= 1e-9` `A-08`).
   - Compute exact signed end-to-end ratio, ideal and net horological torque transmission (`T_net = T_ideal * prod(eta_i)`), and beat rate (`VPH = 2 * Z_e * |R_{c->e}|`).
   - Implement `verifyGearTrainMeshInterference(kernel, stageMeshes, options)` wrapping `verifyWatchGearPairMeshCycle()` (`locateShape` + direct `measureOverlapVolume` / `Common(fuzzy=0)` — never calling `getMinimumDistance()` inside loops, releasing all temporary shapes in `try/finally` so `P-13 = 0`).

2. **Three Escapement Architectures & 3D B-Rep Builders (`packages/horology/src/kinematics/escapements.ts`):**
   - Implement pure kinematics + 3D B-Rep builders (`createPlanarFaceFromCurveLoops` + `extrudeShape`, `isValidShape === true`, `maxTol <= 1e-4 mm`, `P-13 = 0`) for all three `EscapementKind` types (`R10` §2.3):
     - **Swiss Lever (`'swiss-lever'`):** `15T` spoked club-tooth escape wheel, pallet fork with entry/exit stones, double-roller with impulse jewel, and banking pins. Verify exact center distance $d_{ep} = R_{\text{tip}} / \cos(\Phi_{\text{span}}/2)$, half-beat partition ($\theta_{\text{impulse,wheel}} + \theta_{\text{drop}} = \pi / Z_e$), positive draw angle on both stones ($\delta_{\text{draw}} > \arctan\mu$), angular `limits` banking-pin sweep, and direct `measureOverlapVolume()` banking-pin clearance (`0` clean overlap + seeded inward-pin clash detection).
     - **Co-Axial (`'co-axial'`):** Dual-level `8T` coaxial escape wheel (lower impulse wheel + upper radial-locking pinion), 3-stone co-axial lever, and balance roller; verify asymmetric clockwise (direct radial) vs counter-clockwise (indirect tangential) impulse channels and lock/drop partition ($22.5^\circ$ for `8T`).
     - **Chronometer Detent (`'chronometer-detent'`):** `15T` straight-impulse escape wheel, detent arm with locking stone & flexible passing spring, and impulse/discharging rollers; verify single-beat $24^\circ$ unlocking advance and idle-swing passing-spring deflection without unlocking.

3. **48-Month Perpetual Calendar Cam & Lever Lift (`packages/horology/src/kinematics/perpetual-calendar.ts`):**
   - Encode the 4-year Gregorian cycle (`48` sectors of `7.5°`: Year 0 leap Feb=`29`, Years 1–3 common Feb=`28`) onto `@sjcad/assembly` `CamProfileSpec` (`96` segments: `48` `dwell` plateaus + `48` `C2` `cycloidal` transition ramps; `31d/30d/29d/28d` distinct step lifts).
   - Drive all 48 monthly dwell positions + mid-ramp transitions through `solveAssemblyMatesV2()` (`cam_follower`), asserting feeler lift error **`<= 1e-6 mm` (`A-08`)**, verifying month-end extra date-star tooth jumps (`0/1/2/3`) & jumper click clearance, and building the valid 3D B-Rep 48-month cam solid (`P-13 = 0`).

4. **Clean-Room `HG-3` Hand-Wound Movement Blueprint (`packages/horology/src/kinematics/hg3-movement.ts`):**
   - Synthesize SJ Cad's original parametric `HG-3` movement (`OWNER-INPUTS.md` §5.3: ETA 6497-1 `36.60 × 4.50 mm`, 17 jewels, `18,000 A/h`, `46.7 h` reserve used strictly as envelope/part-count yardstick — zero proprietary ETA drawings copied) by composing already-merged `M6.1` + `M6.2` + `M6.3` builders:
     - `Ø36.60 mm` mainplate + 3 bridges (`4.50 mm` total stack), asymmetric 180° steady pins, `S0.8`/`S1.0`/`S1.2` screws (`sourceTag: 'reference-default'`), 17 synthetic-ruby jewels with `H-04 <= 1e-9` press-fit/sideshake/endshake stacks.
     - 4-stage going train (`80/12 m=0.12`, `64/8 m=0.10`, `75/10 m=0.08`, `80/8 m=0.05` -> exact `600:1` center-to-escape -> `18,000 A/h`), 15T Swiss lever escapement, `@sjcad/assembly` hierarchical DAG (`extractAssemblyBom`, `computeAssemblyMassProperties`, `checkAssemblyInterference` `0` clashes), `H-06` VDA 4955 `< 0.020 mm` report (`> 0` on `m = 0.05` fourth wheel), AP242 XCAF STEP export, and `H-07` `DECLARED-GAP` horology turning setup sheet (`0` G-code tokens). Implement `Symbol.dispose` cleanly (`P-13 = 0`).

5. **Out-of-Git OM10 & Marco Lang Local Verification Spec (`packages/horology/src/kinematics/external-movement-specimens.ts`):**
   - Declare metadata for `openmovement-om10` (`CC-BY-SA-3.0`, preserving mandatory *ébauche* marking notice, `redistributionAllowed: false`) and `marco-lang-ml01` (`SPDX Unverified`, `redistributionAllowed: false`).
   - Implement local runner inspecting `.corpus-cache/<id>/` + `.license-ack.json`: when uncached (CI), return `{ status: 'skipped_uncached', ... }` without fabricating metrics; when locally cached, verify `importXcafStep`, `isValidShape`, `getShapeMaxTolerances`, `H-06` VDA 4955 report, and `P-13 = 0`. Never commit third-party STEP files.

6. **CI-Safe Vitest Suites (`packages/horology/tests/m6-3-*.test.ts`):**
   - Follow `A3` §3.2 CI 2-core V8 budget (`coverage < 7m30s`): run full `36–360`-step pure kinematic/`SE(3)` sweeps and `36`-step escapement sweeps; cap BSpline multi-wheel B-Rep `Common(fuzzy=0)` unit sweeps to **`12` steps/stage** split across focused `it(...)` blocks (`{ timeout: 45_000 }`) sharing a `beforeAll`/`afterAll` `HG-3` fixture with explicit `P-13 = 0` checks. Never call `distanceBetween` inside any kinematic loop.
   - Emit leading-ID `[value=<num>]` test titles for **`A-08`** (`maxRatioRelErr <= 1e-9` & perpetual calendar lift `<= 1e-6 mm`) and verify `HG-3` end-to-end (`isValid`, `maxTol <= 1e-4 mm`, `0` clashes, `H-04`, `H-06`, AP242 STEP, `0` G-code `H-07` sheet, `P-13 = 0`).

## Non-Goals
- Do not modify `packages/horology/src/{index,involute-gear,iso-286,tolerance-stack}.ts`, `packages/horology/src/{gears,horology-parts,quality,jewels}/**`, `packages/horology/package.json`, `packages/assembly/**`, `packages/cam/**`, or `packages/app/**`.
- Do not commit third-party OM10/ML01 STEP files or licensed NIHS/ISO/AFNOR tables, and do not edit `docs/architecture/NORTH-STAR.md`.
- Do not call `getMinimumDistance()` / `distanceBetween` inside gear-train or escapement mesh loops.

## Verification Protocol & Dual Build-Gate Sign-Off
Run headless checks and diff isolation:
```bash
npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
git diff --name-only main..HEAD
```
Confirm `boundaries.test.ts` (`5/5`), App JS delta `+0 B` (`<= 439,500 B`), `P-13 = 0`, and fast runtime compatible with CI `coverage < 7m30s`. Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-7-track-a.md` (`SESSION-REPORT-TEMPLATE.md`) recording exact `A-08` ratio/lift errors, escapement lock/drop/draw metrics, `HG-3` part/jewel/clash/STEP/VDA metrics, and timing.

**Mandatory Dual Merge Gate (ADR `017` §4):** Track A PR may NOT merge without **BOTH**:
1. **`@jay` (`jay-verifier`):** `CERTIFIED PASS` (3-layer QA, file allowlist, `npm run verify`, `+0 B` `P-18`, CI `< 7m30s` `coverage`), **AND**
2. **`@hamilton` (`hamilton-analyst`):** Pillar 3 Brief `H4` **`METROLOGY & CONVERSION CERTIFIED PASS`** (`A-08 <= 1e-9` / `1e-6 mm`, `maxTol <= 1e-4 mm`, `H-04 <= 1e-9`, `0` clean B-Rep overlap, 1:1 AP242 STEP / `H-06` / `0`-G-code `H-07` fidelity).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass (`0` errors/warnings/skipped); `m6-3-*.test.ts` proves **`A-08 <= 1e-9`** on the 4-stage going train (`18,000 A/h` exact) and **`<= 1e-6 mm`** across all 48 perpetual-calendar months, valid 3D B-Rep Swiss lever + co-axial + chronometer detent escapements (`maxTol <= 1e-4 mm`, positive draw, `0` banking clash + seeded clash), complete clean-room **`HG-3`** movement (`17` jewels, `0` clashes, `12`-step/stage `Common(fuzzy=0)`, `H-04`/`H-06`/AP242/`H-07` `0` G-code), and `P-13 = 0`, certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `@sjcad/horology` stays 100% headless (`boundaries.test.ts` `5/5`, `0` `occt-wasm` imports), `0` `distanceBetween` calls in kinematic loops, `0` third-party STEP or licensed standard files committed, App JS delta is `+0 B` (`<= 439,500 B`), and `git diff --name-only main..HEAD` touches exclusively Track A's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Negative/zero draw angle, banking pin moved inward (positive clash), invalid stage tooth count or zero efficiency, leap-year boundary transitions (Feb 28 -> Mar 1 vs Feb 29 -> Mar 1), and uncached OM10/ML01 specimens return structured `HorologyMathError`s, detected clashes, or honest `skipped_uncached` results with zero fabricated stats and `P-13 = 0`.
