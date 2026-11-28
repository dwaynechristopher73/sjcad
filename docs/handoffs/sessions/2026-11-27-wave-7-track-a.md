# Session Handoff Report — `2026-11-27-wave-7-track-a`

- **Slice ID & Branch:** `M6.3-MOVEMENT-KINEMATICS` (`feat/wave-7-track-a`, branched from `main` `da272c1`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~58%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** Pending commit below (recorded in swarm completion report & `git log -1`)
- **North Star Alignment Check:** `PASS` (`docs/architecture/NORTH-STAR.md` untouched; 100% headless `@sjcad/horology`; canonical `mm`/`rad`, right-handed Z-up; `horology` `brepTol = 1e-4 mm` / `solverTol = 1e-6 mm`; zero licensed tables or third-party STEP files committed)

## 1. Completed Deliverables
All files created strictly within Wave 7 Track A's Disjoint File Ownership Allowlist (`packages/horology/src/index.ts` and all existing files untouched):

1. **`packages/horology/src/kinematics/gear-train-kinematics.ts`**
   - Implements `simulateGearTrainKinematics()` driving arbitrary `N`-stage external/internal watch gear trains through `@sjcad/assembly`'s `solveAssemblyMatesV2()` (`revolute` + `gear_ratio`) with `angularTolRad: 1e-11`, `linearTolMm: 1e-9`, `internalStopTol: 1e-13`, topological DAG stage-by-stage solve + full coupled verification pass, and defensive free-body-only `warmStartState.poses` filtering.
   - Computes signed end-to-end ratio, center-to-escape ratio, ideal/net horological torque transmission (`T_net = T_ideal * prod(eta_i)`), and exact beat rate (`VPH = 2 * Z_e * |R_{c->e}|`).
   - Implements `verifyGearTrainMeshInterference()` wrapping `verifyWatchGearPairMeshCycle()` (`locateShape` + direct `measureOverlapVolume` / `Common(fuzzy=0)`; zero `getMinimumDistance()` calls inside loops; `P-13 = 0`).
2. **`packages/horology/src/kinematics/escapements.ts`**
   - Implements kinematic analyzers + valid 3D B-Rep builders (`createPlanarFaceFromCurveLoops` + `extrudeShape`, `maxTol <= 1e-4 mm`, `Symbol.dispose`, `P-13 = 0`) for all three `EscapementKind` architectures:
     - **Swiss Lever (`'swiss-lever'`):** `15T` spoked club-tooth escape wheel, pallet fork, double-roller with impulse jewel pin, banking pins, exact tangent-circle `d_ep = R_tip / cos(Phi_span/2)` (`3.695042 mm`), half-beat impulse/drop partition (`10.5° + 1.5° = 12°`), positive draw check (`+5.1572°` entry / `+7.1572°` exit over `atan(0.12)`), angular `limits` mate verification (`verifySwissLeverBankingLimits`), and direct `measureOverlapVolume()` banking-pin sweep (`verifySwissLeverBankingPinClearance` — `0` clean overlap + seeded inward-pin clash detection).
     - **Co-Axial (`'co-axial'`):** Dual-level `8T` coaxial escape wheel (lower impulse wheel + upper radial-locking pinion), 3-stone co-axial lever, balance roller; verifies `22.5°` half-cycle advance and asymmetric clockwise (`direct-radial`) vs counter-clockwise (`indirect-tangential`) impulse channels.
     - **Chronometer Detent (`'chronometer-detent'`):** `15T` straight-impulse escape wheel, detent arm with locking stone & `0.03 mm` passing spring, impulse/discharging rollers; verifies `24°` single-beat unlocking advance and idle-swing passing-spring deflection (`returnSwingUnlocked = false`, `returnSwingImpulseDeg = 0`).
3. **`packages/horology/src/kinematics/perpetual-calendar.ts`**
   - Encodes the exact 4-year Gregorian cycle (`48` sectors of `7.5°`, `1,461` days: Year 0 leap Feb=`29`, Years 1–3 common Feb=`28`) onto `@sjcad/assembly` `CamProfileSpec` (`96` segments: `48` `dwell` plateaus + `48` `C2`-smooth `cycloidal` transition ramps).
   - Drives all 96 dwell midpoints & mid-ramp transitions through `solveAssemblyMatesV2()` (`slider` + `cam_follower`) with free-body-only warm start (`maxLiftErrorMm = 1.35e-9 mm <= 1e-6 mm`), verifies leap-year (`2` extra jumps) vs common-year (`3` extra jumps) Feb transitions & jumper-click clearance, and builds a valid 3D B-Rep 48-month cam solid (`P-13 = 0`, `Symbol.dispose`).
4. **`packages/horology/src/kinematics/hg3-movement.ts`**
   - Clean-room SJ Cad original parametric `HG-3` hand-wound movement (`SJ-HG3-16.5L`, ETA 6497-1 `Ø36.60 × 4.50 mm`, `17` jewels, `18,000 A/h`, `46.67 h` reserve at 7 turns used strictly as envelope/part-count yardstick).
   - Composes `Ø36.60 mm` mainplate (`1.45 mm`) + 3 disjoint bridges (`0.85 mm`, total stack `4.50 mm`), 4-stage going train (`80/12 m=0.12`, `64/8 m=0.10`, `75/10 m=0.08`, `80/8 m=0.05` -> exact `600:1` center-to-escape -> `18,000 A/h`), `15T` Swiss lever escapement (`R_tip = 1.95 mm` clearing `a4 = 2.20 mm` fourth arbor across full `360°`), `17` synthetic-ruby jewels (`6` lower + `6` upper pivot hole jewels + `2` balance cap jewels + `2` pallet stones + `1` impulse jewel) with `H-04` press-fit/sideshake/endshake stacks, asymmetric 180°-foolproof steady pins, `S0.8`/`S1.0`/`S1.2` screws (`sourceTag: 'reference-default'`), `@sjcad/assembly` hierarchical DAG (`54` instances, `43` unique parts, `0` clashes, `16.7602 g`, `1,933.5834 mm³`), `H-06` VDA 4955 (`160` edges `< 0.020 mm` on `m = 0.05` fourth wheel), AP242 XCAF STEP (`11,760,652 B`, `54` leaves), `H-07` `DECLARED-GAP` horology setup sheet (`0` G-code tokens), and idempotent `releaseAll()` / `Symbol.dispose` (`P-13 = 0`).
5. **`packages/horology/src/kinematics/external-movement-specimens.ts`**
   - Pure headless (zero `node:fs`/DOM imports) metadata + local verification runner for `openmovement-om10` (`CC-BY-SA-3.0`, preserving mandatory *ébauche* marking notice, `redistributionAllowed: false`) and `marco-lang-ml01` (`SPDX Unverified`, `redistributionAllowed: false`, `ciAutomationAllowed: false`).
   - Strictly enforces Zero-Fabrication `skipped_uncached` when `.corpus-cache/<id>/` is empty, rejects missing/incomplete `.license-ack.json` (including OM10 *ébauche* acknowledgment), and verifies locally cached STEP files via `importXcafStep()`, `isValidShape()`, `getShapeMaxTolerances()`, and `analyzeVda4955SubThresholdFeatures()` with `P-13 = 0` cleanup.
6. **`packages/horology/tests/m6-3-{gear-train-and-calendar,escapements,hg3-and-specimens}.test.ts`**
   - 3 focused CI-safe Vitest suites (`13` tests total, `~20.2 s` total desktop runtime -> safely within CI `coverage < 7m30s` budget), emitting leading-ID `[value=<num>]` test titles for `A-08` and verifying all accuracy, edge/diagnostic trap, and `P-13 = 0` invariants.

## 2. Dual Verification Gate Results (`@jay` 3-Layer QA + `@hamilton` Metrology & Conversion Gate)
- **Layer 1 (Headless Gate — Executed by Builder; Pending Independent `@jay` Certification):**
  - `npm run typecheck`: `PASS` (`7/7` workspaces, all tsconfigs clean)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings across all 7 workspaces)
  - `npm run test:unit`: `PASS` (`121/121` test files, `636/636` tests passed, `0` failed, `0` skipped; `boundaries.test.ts` `5/5 PASS`; `@sjcad/horology` `14/14` files / `48/48` tests passed)
  - `npm run build` & `npm run check:bundle` (`P-18`): `PASS` — **`438,846 B` App JS (`+0 B` delta vs base `<= 439,500 B`, strictly `3` `.js` assets) / `4,620,162 B` Kernel WASM Brotli `q=11`**
  - `npm run test:e2e`: Deferred to `@coordinator` / `@jay` PR gate (Track A is `kernel-only`, `0` files modified in `packages/app/**`)
  - WASM Handle Leak Check (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`): `PASS` (`P-13 = 0` across all 3 `m6-3-*.test.ts` suites and standalone metrology run)
- **Layer 2 (Live / Scripted Hands-On Visual QA):** `N/A (kernel-only slice)`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending PR creation by `@coordinator`
- **`@jay` QA Verdict:** Pending independent `@jay` review on PR
- **Pillar 3 — End-User Metrology, Sub-Unit Accuracy & Physical Conversion Metrics (Builder Telemetry; Pending Independent `@hamilton` Certification):**
  - **Active Precision Profile & Smallest-Unit Delta:** `horology` (`brepTol = 1e-4 mm`, `solverTol = 1e-6 mm`):
    - **`A-08` 4-Stage `4,000:1` Going Train (`72` steps + `1e-3 rad` seed perturbation):** `maxRatioRelativeError = 5.91e-15 <= 1e-9` (`169,000×` margin), `maxLinearResidualMm = 0`, `maxAngularResidualRad = 2.58e-8 <= 1e-6`, beat rate = `18,000.000000 A/h` exact.
    - **`A-08` 48-Month Perpetual Calendar (`96` dwell & ramp samples):** `maxLiftErrorMm = 1.35e-9 mm <= 1e-6 mm` (`741×` margin), `1,461` cycle days exact.
    - **Escapements (Swiss Lever / Co-Axial / Chronometer Detent):** All 3D B-Rep solids `isValid === true`, `maxTol <= 1e-4 mm`; Swiss lever `36`-step banking sweep `0` overlap + seeded inward clash caught; negative/zero draw throws `HorologyMathError`.
    - **`HG-3` Full Movement (`54` instances, `43` unique parts, `17` jewels):** `allPrototypesValid = true`, `maxPrototypeToleranceMm = 5.10e-6 mm <= 1e-4 mm`, `0` static clashes, `48` direct `Common(fuzzy=0)` gear-mesh steps (`12` steps × `4` stages) `0` overlap (`2.51 s` Stages 1–2 + `3.74 s` Stages 3–4 incl. `m = 0.05` BSpline), `H-04` 17-jewel press-fit (`0.010 mm`) / sideshake / endshake & 3D axial stack within spec.
  - **UI-to-Kernel-to-Export Unit Parity:** `N/A (headless-only)`
  - **3D Print / Casting Conversion:** `N/A (not touched)`
  - **CNC / CAM / Horology Tier-1 Handoff Conversion:** AP242 XCAF STEP (`11,760,652 B`, `54` leaves, `audit.valid = true`, `1.64 s`), `H-06` VDA 4955 (`160` edges `< 0.020 mm` on `m = 0.05` fourth wheel), `H-07` `DECLARED-GAP` horology setup sheet (`0` forbidden G-code tokens).
  - **Laser / Plotter / Die Conversion:** `N/A (not touched)`
  - **`@hamilton` Metrology & Conversion Verdict:** Pending independent `@hamilton` Brief `H4` review on PR

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **Referenced ADRs & Specs:** `ADR 017`, `R10` §2.1–§2.7, `A3` §3.1–§3.2 & §4.1, `OWNER-INPUTS.md` §3.6/§4/§5.3/§6.
- **High-Ratio (`4,000:1`) Solver Conditioning:** Solving `N` stages topologically stage-by-stage (`6`-DOF `revolute` + `gear_ratio` per stage, `initialLambda: 1e-10`) before a coupled full-train `solveAssemblyMatesV2()` verification pass eliminates stage-1 residual amplification, converging from a `1e-3 rad` perturbation on all 4 shafts down to `5.91e-15` relative error in `~109 ms` (for 72 steps). Note: `Math.acos(1 - 1.5 * Number.EPSILON)` on orthonormalized `SO(3)` matrices imposes a natural `2.58e-8 rad` floor on `revolute` angular residual (well inside `A-02 <= 1e-6 rad`).
- **CI 2-Core V8 Coverage Budget (`< 7m30s`):** Splitting `HG-3` barrel drum (`buildMainspringBarrel`) and coaxial 80T gear (`buildWatchGear3D`), using horological `ogival` arcs on Stages 1–3 (`m = 0.12/0.10/0.08`) while keeping Stage 4 (`m = 0.05` `80T × 8T`) in full `epicycloid` BSpline mode (`H-06 = 160` edges), and running AP242 STEP export in its own `45_000 ms` `it(...)` block brought full `HG-3` build + static interference + BOM/mass down to `9.80 s` desktop and all 3 `m6-3-*.test.ts` suites combined to `20.2 s` desktop (`~55–70 s` CI V8).
- **Horology Clean-Room Spatial Clearance & Pillar 3 Re-Verification Fixes (Post-`52ca6a7`):**
  - **World-Space Going-Train Phasing (`hg3-movement.ts`):** Added `computeWorldPinionMeshingAngleRad()` setting each meshing pinion's world `rz = alpha + computeWatchPinionMeshingPhaseRad(Z_p) + (Z_w / Z_p) * (alpha - wheelWorldRzRad)` along each stage's line-of-centers angle `alpha = atan2(y_p - y_w, x_p - x_w)` (`0°`, `+20°`, `-25°`, `-70°`), verified via explicit world-space `Common(fuzzy=0)` `measureOverlapVolume === 0` assertions on all 4 placed `HG-3` stages in `m6-3-hg3-and-specimens.test.ts`.
  - **Swiss Lever True Tangent-Circle Pallet-Fork Geometry (`escapements.ts`, `hg3-movement.ts`):** Corrected pallet arm orientation to the true tangent-circle angle `π ± (π/2 - spanHalf)` (`±60°` for `15T` `2.5`-pitch span) and tangent radius `R_tip * tan(spanHalf)` with `+0.03 mm` outward rest clearance, clamped hub radius strictly inside `d_ep - R_tip - 0.04 mm`, gave fork horns `+0.04 mm` roller clearance, removed the `kinematicContactPairs` mask from `staticInterference`, and added explicit `measureOverlapVolume === 0` assertions for `escapeWheel <-> palletFork` and `palletFork <-> doubleRoller` in both `m6-3-escapements.test.ts` and `m6-3-hg3-and-specimens.test.ts`.
  - Sizing `HG-3`'s `15T` Swiss lever escape wheel to authentic wristwatch `R_tip = 1.95 mm` (`< a4 = 2.20 mm`) guarantees `0.14 mm` radial clearance from the fourth-wheel arbor across all `360°` of rotation (`0` static clashes across all 54 movement instances).
- **Pure Headless Specimen Helper:** `external-movement-specimens.ts` uses an injected `ExternalSpecimenCacheReader` with zero `node:fs` imports, compiling cleanly under `packages/horology/tsconfig.json`'s `"types": []` and remaining 100% browser/worker-bundle safe for `chore/wave-7-close` barrel re-export.

## 4. Remaining Work
None — Track A (`M6.3-MOVEMENT-KINEMATICS`) is 100% complete on `feat/wave-7-track-a` and ready for `@coordinator` PR creation and independent `@jay` + `@hamilton` Dual Build-Gate certification.

## 5. Recommendations for `@planner` / `@coordinator`
- In `chore/wave-7-close`, re-export `./kinematics/{gear-train-kinematics,escapements,perpetual-calendar,hg3-movement,external-movement-specimens}.js` from `packages/horology/src/index.ts` and wire desktop `bench` hooks for `A-08` and full `4 × 36` all-epicycloid `HG-3` sweeps (`primaryStagesMode: 'epicycloid'`).
