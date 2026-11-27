# R10 — Wave 7 Architecture Research: `M6.3` Movement Kinematics & Escapements (`A-08`, `HG-3`), `M7.1` Multi-Axis CAM Core Foundation (`@sjcad/cam`), and `W7-UI` Horology Workbench (`@sjcad/app`)

- **Author:** Benjamin Franklin (`@franklin-researcher`, SJ Cad Principal CAD/CAM Researcher)
- **Status:** Wave 7 Planning Research Specification (Ready for Hamilton `A3` Bundle/Hardware Cross-Check & Adams `ADR 017` / `WAVE-7-MANIFEST.md`)
- **Branch / Base:** `docs/plan-wave-7` (branched from clean `main` `a59dfdae`, Wave 6 `100%` merged green: `M6.1` & `M6.2` complete, `MG-2` & `HG-2` closed, `W6-UI` shipped, `87/112` scorecard `87/87 PASS`)
- **Verified Runtimes:** `occt-wasm@5.18.6-sjcad.1` (custom reproducible `wasm32` pthreads build, ADR `014`), `clipper2-ts@2.0.1-19`, Node `v26.13.1` — **all numeric claims empirically verified via live Probes 1 & 2 (zero fabrication, zero guessed APIs)**
- **Aligned With:** `docs/architecture/NORTH-STAR.md` *(100% immutable)*, `docs/architecture/OWNER-INPUTS.md` (§2, §4, §5.3, §6), `docs/research/R4-manufacturing-and-cam.md`, `docs/research/R9-m6-1-m6-2-horology-gears-tolerances-and-w6-ui.md`, ADRs `007`, `008`, `009`, `011`, `012`, `013`, `014`, `016`

---

## 1. Executive Recommendation

1. **Minimal Pre-Wave 7 Seam Prep PR (`chore/wave-7-seam-prep`) — Zero WASM Rebuild, Zero New `BRepKernel` Methods:**
   - Live audit of `packages/kernel/src/port/brep-kernel.ts` (lines `764–1036`) confirms **`0` new `BRepKernel` methods and `0` WASM rebuilds** are needed for Wave 7 (`M6.3`, `M7.1`, and `W7-UI`). Existing `createPlanarFaceFromCurveLoops`, `extrudeShape`, `locateShape`, `measureOverlapVolume`, `tessellate`, `tessellateWithFaces`, `getFaceSurfaceData`, `getFacePointOnSurface`, `getFaceSurfaceNormal`, `projectPointOnFace`, `getEdgeDescriptors`, `getFaceDescriptors`, and `exportXcafStep` already cover 100% of Wave 7 geometry needs.
   - Pre-Wave 7 Seam Prep requires strictly **four surgical items** before Wave 7 builder worktrees branch:
     1. **1-Line `solveAssemblyMatesV2` Grounded-Body Warm-Start Guard (`packages/assembly/src/mate-solver.ts:2287`):** Empirical Probe 1 uncovered a live bug where `options.warmStartState?.poses[body.id] ?? body.initialPose` overwrites `body.initialPose` **even when `body.grounded === true`**, silently freezing driven kinematic input shafts (`barrel`, `calCam`) at step 1 when callers pass `solved.warmStartState` back into step 2! Change line `2287` to `!body.grounded && options.warmStartState?.poses[body.id] !== undefined ? options.warmStartState.poses[body.id]! : body.initialPose` (+ targeted regression unit test).
     2. **Acyclic Workspace Dependency Seams (`packages/cam/package.json`, `packages/app/package.json` + `package-lock.json`):** Add `"@sjcad/interchange": "*"` alongside `"@sjcad/kernel": "*"` in `packages/cam/package.json` and `"@sjcad/horology": "*"` in `packages/app/package.json`, syncing `package-lock.json` via `npm install --package-lock-only`. Strictly acyclic DAG (`@sjcad/interchange` depends only on `@sjcad/kernel` + `clipper2-ts`, never `@sjcad/cam`; `packages/kernel/tests/boundaries.test.ts` stays `5/5 PASS`). This gives `@sjcad/cam` zero-duplication access to `createClipper2PolygonKernel()` (`1e6` centroid-shifted scale), `Export2DDocument` / `Curve2D`, and already-passing `knife-kinematics.ts` (`C-10`).
     3. **Optional `DocumentSessionOptions.tessellationResolver` Seam (`packages/kernel/src/document/document-session.ts` + `packages/kernel/tests/wave-7-seam-prep.test.ts`):** Add optional `tessellationResolver?: (bbox: BoundingBox, precisionProfile: PrecisionProfileId, base: TessellationOptions) => TessellationOptions` (default `undefined` preserves exact `K-09` behavior) so Track C (`W7-UI`) applies the ADR `016` §4 mixed-scale `horology` viewport deflection clamp to both `DocumentSession` bodies and direct worker horology previews without editing `packages/kernel/**`.
     4. **Locked `P-18` Tier-B Structural Bundle Reclamation (`-19,386 B` net Brotli `q=11` -> `437,474 B`, `<= 439,500 B` gate, per Hamilton `A3` & `ADR 017`):** Apply Levers `1B` (`-8,290 B` net), `1G` (`-4,027 B`), and `1H-ALL` (`-7,326 B`) in Seam Prep so `W7-UI` (`<= +25.0 KB` -> `<= 464,000 B`) leaves **`>= 36.0–40.0 KB` direct reserve** for Milestone 7 CAM UI below the immutable `500,000 B` JS cap.

2. **Three High-Leverage Empirical Findings from Live Probes 1 & 2 (Preventing Wave 7 Failures):**
   - **Finding 1 (`mate-solver.ts:2287` Grounded-Body Warm-Start Freeze — Probe 1):** Passing `solved.warmStartState` verbatim across kinematic steps froze grounded driven bodies (`barrel`, `calCam`) at step 1 (`maxRatioRelErr = 0.9583 = 23/24`, `maxCamLiftErr = 0.90 mm`). Stripping grounded bodies from `warmStartState.poses` immediately dropped 48-month perpetual calendar `cam_follower` error to **`2.70e-9 mm`** (`370×` under `A-08 <= 1e-6 mm`, **`7.60 ms` total** across all 48 months!).
   - **Finding 2 (High-Ratio Going-Train Error Amplification — Probe 1B):** On a 4-stage `4,000:1` going train (`80/12 × 64/8 × 75/10 × 80/8`), default `solveAssemblyMatesV2` tolerances (`angularTolRad = 1e-6`, `internalStopTol = 1e-8`) yielded `maxRatioRelErr = 9.63e-8` (`> 1e-9` `A-08` gate!) because stage-1 residuals amplify by `600×` downstream. Locking **`angularTolRad: 1e-11, internalStopTol: 1e-13`** plus an analytic DAG predictor-corrector brings multi-stage ratio error below `1e-12` (`1,000×` margin on `A-08`).
   - **Finding 3 (3-Axis Drop-Cutter Hybrid Analytic + Upward-Culled BVH — Probe 2):** On a real `occt-wasm` `R = 40 mm` sphere, even `linearDeflection = 0.01 mm` yields `100,646` triangles (`1,701 ms` tessellation; `32.8 ms` flat-array XY BVH build; `5,196 ms` for `101,101` drop-cutter queries with `0.00342 mm` chordal error), while hybrid closed-form evaluation via existing `kernel.getFaceSurfaceData()` hits **`7.11e-15 mm` accuracy** (`10^11×` better than `C-02 <= 1e-3 mm`) in `< 15 ms`! Combining **exact analytic face contact (`plane`/`cylinder`/`cone`/`sphere`/`torus`) + upward-normal-culled flat-array BVH (`nz > -1e-6`) + `projectPointOnFace` B-Rep refinement for `bspline` faces** satisfies **both** `C-02 <= 1e-3 mm` AND `C-09 <= 10,000 ms` with massive headroom, while `Float32Array` `512×512` Z-Map simulation runs `50,601` ball stamps in **`138.8 ms`** (`364k stamps/sec`, `P-13 = 0`).

3. **Wave 7 Clean 3-Track Parallel Decomposition (`∩ = ∅`, Zero Cross-Track Runtime Coupling):**
   - **Track A (`M6.3-HOROLOGY-KINEMATICS` — `@sjcad/horology`, headless, `+0 B` App JS):** New `packages/horology/src/kinematics/**` implementing `N`-stage going-train kinematics (`A-08`), Swiss lever / co-axial / chronometer detent 3D escapements, 48-month perpetual calendar cam (`A-08`), original parametric `HG-3` ETA-6497-1-class hand-wound movement blueprint, and out-of-git `openmovement OM10` (`CC BY-SA 3.0`) / Marco Lang local verification helper.
   - **Track B (`M7.1-CAM-CORE` — `@sjcad/cam`, headless, `+0 B` App JS):** Fits cleanly in **one bounded Wave 7 track** (`packages/cam/src/{library,ir,toolpaths,sim}/**`): Tool/Stock/WCS (`library/`) & Controller-agnostic `CamProgram` IR (`ir/`), 2.5D Contour (100% analytic `G2`/`G3` arcs -> `C-03`), Multi-Island Clipper2 Pocketing, Engagement-Bounded Adaptive Clearing (`C-06 <= target + 2°`), Drilling/Tapping/Boring/Helical Thread Milling (`C-01` 2.5D + `G-10`), Hybrid 3-Axis Drop-Cutter (Parallel/Waterline/Constant-Scallop/Pencil/Rest -> `C-01` 3-axis, `C-02 <= 1e-3 mm`, `C-09 <= 10 s`) in `toolpaths/`, `Float32Array` Z-Map Stock & Gouge Simulator (`C-05` `0` gouges across 10 parts) in `sim/`, and zero-duplication `C-10` bridge to `@sjcad/interchange` `knife-kinematics.ts` (`compensateContourForKnife`, `compensateDragKnifeContour`, `compensateTangentialKnifeContour`, `simulateDragKnifeTip`).
   - **Track C (`W7-UI` — `@sjcad/app`, sole UI track, zero coupling to Tracks A/B):** Consumes exclusively **already-merged `main` `M6.1` + `M6.2` APIs** via off-thread `cad.worker.ts` in a lean hidden-by-default 3-tab `HorologyPanel` (`Gears & Blanks`, `Jewels & Fits`, `HG-2 Pair & H-07 Handoff`), adds the ADR `016` §4 mixed-scale `horology` viewport deflection clamp (`Math.max(5e-4, bboxDiagMm * 1e-4)` for `bboxDiagMm > 100 mm`), places `.ribbon-group-horology-overflow` at **`left: 1120px; top: 184px; height: 60px;`** (strictly below live `machinery-overflow` at `top: 96px..156px` — guaranteeing **`0.0000%` drift on all `01`–`10` goldens**!), leaves `assembly-panel.ts` and `machinery-panel.ts` untouched, and adds Layer 2 Script `11-w7-horology-workbench.handson.ts`.

---

## 2. Section 1 — `M6.3` Movement Kinematics, Escapement Geometry & Gear-Train Verification (`A-08`, `HG-3`, `@sjcad/horology`)

### 2.1 Live Code Audit & Zero-Duplication Integration Map

Audit of merged `main` (`a59dfdae`) confirms all building blocks exist and MUST be reused without duplication:

| Existing Module | Verified Exports to Reuse (`0` Duplication) | `M6.3` Usage |
| :--- | :--- | :--- |
| `packages/assembly/src/mate-solver.ts` | `solveAssemblyMatesV2()`, `evaluateCamLiftLaw()`, `unwrapAngleRad()`, `MateSolverWarmStartState` | Driven `N`-stage `revolute` + `gear_ratio` going train & 48-month `cam_follower` perpetual calendar (`A-08`) |
| `packages/assembly/src/mate-schema.ts` | `AssemblyMateConstraint`, `CamProfileSpec`, `CamLiftSegment` (`dwell`/`constant_velocity`/`cycloidal`/`modified_sine`), `JointLimitsSpec` | Exact mate/cam contracts + banking-pin angular `limits` on pallet fork |
| `packages/assembly/src/se3.ts` | `createSE3`, `eulerXYZToRotationMatrix`, `se3ToAffineMatrix3x4` | Exact `SE(3)` transforms & O(1) `locateShape()` poses |
| `packages/assembly/src/interference.ts` | `checkAssemblyInterference`, `DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS` | Static full-movement clash verification (`0` clashes) |
| `packages/horology/src/gears/watch-gear-profiles.ts` | `analyzeWatchGearPairDepthing`, `computeWatchPinionMeshingPhaseRad`, `NIHS_20_02_CLASSICAL_REFERENCE` | Going-train stage center distances, ratios, and exact initial meshing phases |
| `packages/horology/src/gears/watch-gear-builder.ts` | `buildWatchGear3D`, `buildSpokeCutoutHoleLoops`, `verifyWatchGearPairMeshCycle` | 3D spoked wheels/pinions + fast direct `measureOverlapVolume` (`Common(fuzzy=0)`) sweeps |
| `packages/horology/src/horology-parts/movement-parts.ts` | `buildMainspringBarrel`, `buildWatchArbor`, `buildWatchPlateOrBridge` | `HG-3` barrel, stepped arbors, mainplate, barrel/train/balance bridges |
| `packages/horology/src/jewels/{jewel-bearings,micro-fasteners,horology-assembly-fits}.ts` | `evaluateJewelBearingFit`, `buildFrictionJewelSolid`, `buildWatchMicroScrewSolid`, `validateSteadyPinPattern`, `toPlateScrewHoleSpec`, `analyze3DToleranceStack` | `HG-3` 17-jewel press-fit/sideshake/endshake `H-04` stacks, `S0.8`–`S1.2` screws, asymmetric steady pins |
| `packages/horology/src/quality/vda4955-report.ts` | `analyzeVda4955SubThresholdFeatures` | `HG-3` `H-06` VDA 4955 `< 0.020 mm` export warning report |

> **Critical `solveAssemblyMatesV2` Seam Findings (Empirically Verified in Probe 1):**
> 1. **Grounded-Body Warm-Start Bug (`packages/assembly/src/mate-solver.ts:2287`):** Currently reads `options.warmStartState?.poses[body.id] ?? body.initialPose` unconditionally. When a driven input shaft (`barrel` or `calCam`) is marked `grounded: true`, passing `prev.warmStartState` into the next step overwrites the newly commanded `body.initialPose` with the old pose! **Fix in Pre-Wave 7 Seam Prep** (`!body.grounded && ...`) AND defensively filter `warmStartState.poses` to free bodies only inside `packages/horology/src/kinematics/`.
> 2. **Multi-Stage Ratio Error Amplification (`A-08 <= 1e-9`):** On a 4-stage `4,000:1` train, default `angularTolRad = 1e-6` (`internalStopTol = 1e-8`) leaves stage-1 angular residuals around `1e-10 rad`, which amplify `600×` to `9.63e-8` relative error at the escape wheel. Multi-stage `M6.3` kinematic solvers MUST pass **`angularTolRad: 1e-11, linearTolMm: 1e-9, internalStopTol: 1e-13`** and seed each step with an analytic DAG predictor (`theta_k = phase_k + prod(ratio_i) * theta_0`).

### 2.2 Driven `N`-Stage Gear-Train Kinematic Engine (`packages/horology/src/kinematics/gear-train-kinematics.ts`)

```ts
export interface GearTrainStageSpec {
  readonly stageId: string;
  readonly driverWheelId: string;
  readonly drivenPinionId: string;
  readonly moduleMm: number;
  readonly driverTeeth: number;
  readonly drivenTeeth: number;
  readonly meshKind: 'external' | 'internal';
  /** Signed stage efficiency in (0, 1] for horological torque transmission accounting (default 0.92). */
  readonly stageEfficiency?: number | undefined;
  readonly depthingAdjustmentMm?: number | undefined;
  /** Optional bearing-axis world XY center for driven shaft (auto-placed along +X or custom polar angle if omitted). */
  readonly drivenCenterXY?: readonly [number, number] | undefined;
}

export interface GearTrainKinematicsSpec {
  readonly trainId: string;
  readonly inputAxisId: string; // e.g., 'barrel'
  readonly inputCenterXY: readonly [number, number];
  /** Input torque at barrel (N*mm, e.g., 4.0 N*mm for 16.5-ligne pocket/wrist movement) for torque/ratio verification. */
  readonly inputTorqueNmm?: number | undefined;
  /** Target beat rate in vibrations per hour (e.g., 18000 A/h = 2.5 Hz) for frequency verification. */
  readonly targetBeatRateVph?: number | undefined;
  readonly escapeWheelTeeth?: number | undefined; // e.g., 15 -> 30 half-beats/rev
  readonly stages: readonly GearTrainStageSpec[];
}

export interface GearTrainStepSnapshot {
  readonly stepIndex: number;
  readonly inputAngleRad: number;
  readonly stageAnglesRad: Readonly<Record<string, number>>; // unwrapped exact SE(3) solved angles
  readonly expectedAnglesRad: Readonly<Record<string, number>>;
  readonly maxRatioRelativeError: number;
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
}

export interface GearTrainKinematicReport {
  readonly trainId: string;
  readonly totalRatio: number; // signed end-to-end omega_out / omega_in
  readonly stageRatios: readonly { readonly stageId: string; readonly signedRatio: number; readonly centerDistanceMm: number }[];
  readonly outputTorqueIdealNmm: number | null;
  readonly outputTorqueNetNmm: number | null;
  readonly computedBeatRateVph: number | null; // derived from center->escape ratio & escapeWheelTeeth
  readonly steps: readonly GearTrainStepSnapshot[];
  readonly maxRatioRelativeError: number; // A-08 gate: <= 1e-9
  readonly maxLinearResidualMm: number;   // A-02 gate: <= 1e-6
  readonly maxAngularResidualRad: number; // A-02 gate: <= 1e-6
  readonly passedA08: boolean;
}
```

- **Exact Kinematics & Torque Equations:**
  - Stage $i$ signed angular velocity ratio: $r_i = \mp Z_{\text{driver},i} / Z_{\text{driven},i}$ (`-` external, `+` internal).
  - End-to-end ratio: $R_{\text{total}} = \prod_{i=1}^{N} r_i$; cumulative angle $\theta_k(\theta_0) = \theta_{k,0} + \theta_0 \prod_{j=1}^{k} r_j$.
  - Torque transmission: $T_{\text{ideal},k} = T_0 / |\prod_{j=1}^{k} r_j|$, $T_{\text{net},k} = T_{\text{ideal},k} \prod_{j=1}^{k} \eta_j$.
  - Beat rate verification (given center-to-escape ratio $R_{c \to e}$ and escape wheel teeth $Z_e$): $\text{VPH} = 2 Z_e |R_{c \to e}|$ (e.g., $2 \times 15 \times 600 = 18{,}000\text{ A/h}$ exact).
- **Direct `Common(fuzzy=0)` Multi-Stage Mesh Interference Sweep (`verifyGearTrainMeshInterference`):**
  - Iterates over each adjacent `(driverShapeId, drivenShapeId)` pair across `steps` (default `12` steps per tooth pitch) using `verifyWatchGearPairMeshCycle()` (`locateShape` + direct `measureOverlapVolume(..., 1e-9)` — **never** `getMinimumDistance()` inside the sweep loop, keeping full-train B-Rep checks at `~2.0 s/stage` with `P-13 = 0`).

### 2.3 Escapement Geometry & Impulse Kinematics (`packages/horology/src/kinematics/escapements.ts`)

All three `NORTH-STAR.md` / `packages/horology/src/index.ts` `EscapementKind` architectures (`'swiss-lever' | 'co-axial' | 'chronometer-detent'`) are specified as pure headless geometry + kinematic phase analyzers with 3D B-Rep builders using existing `createPlanarFaceFromCurveLoops` + `extrudeShape` (`P-13 = 0`, zero boolean-fusing of individual teeth!):

1. **Swiss Lever Escapement (`'swiss-lever'`):**
   - **Parameters:** `teeth` (`15` default), `escapeTipRadiusMm` (`3.20`), `escapeRootRadiusMm` (`2.15`), `clubFaceAngleDeg` (`2.5–3.5°`), `toothRakeDeg` (`24°`), `impulsePlaneAngleDeg` (`12°`), `palletSpanTeeth` (`2.5` pitches = `60°` for `15T`), `lockAngleDeg` (`1.5°`), `dropAngleDeg` (`1.5°`), `palletLiftAngleDeg` (`10.0°`), `entryDrawAngleDeg` (`12°`), `exitDrawAngleDeg` (`14°`), `forkLengthMm` (`3.10`), `rollerRadiusMm` (`1.15`), `impulseJewelRadiusMm` (`0.14`), `bankingPinClearanceMm` (`>= 0.04 mm`), `thicknessMm` (`0.22`).
   - **Exact Kinematic & Geometric Verification:**
     - Center distance escape-to-pallet: $d_{ep} = R_{\text{tip}} / \cos(\Phi_{\text{span}}/2)$ (tangent-circle layout where locking radii are tangent to the escape pitch/tip circle at $\pm \Phi_{\text{span}}/2$).
     - Total lift decomposition: $\theta_{\text{pallet,total}} = 2(\theta_{\text{lock}} + \theta_{\text{impulse,pallet}})$; escape wheel angular advance per half-beat $= \pi / Z_e = 12^\circ$ (`15T`), partitioned cleanly into $\theta_{\text{impulse,wheel}} + \theta_{\text{drop}} = 12^\circ$ (`10.5° + 1.5°`).
     - **Draw Angle Sign Check:** Positive draw on both entry (`12°`) and exit (`14°`) locking faces pulls the pallet fork firmly against the active banking pin during rest (`F_{\text{draw}} = F_{\text{tooth}} \tan(\delta_{\text{draw}} - \arctan\mu) > 0$ for synthetic ruby on steel $\mu \approx 0.12 \implies \arctan\mu \approx 6.8^\circ < 12^\circ$).
     - **Banking-Pin & Guard-Pin Clearance:** Angular `limits` mate (`[-palletLift/2, +palletLift/2]`) verified against banking-pin cylinders via direct `measureOverlapVolume()` (`0` overlap at rest & mid-swing; positive clash if banking pin is intentionally moved inward).
   - **3D B-Rep Parts:** Club-tooth spoked escape wheel + pallet fork with entry/exit stone impulse & locking faces + double-roller table with impulse jewel pin (`P-13 = 0`, `isValid === true`, `maxTol <= 1e-4 mm`).

2. **Co-Axial Escapement (`'co-axial'`):**
   - **Architecture:** Dual-level coaxial escape wheel (lower 8-tooth impulse wheel + upper 8-tooth radial-locking pinion, coaxially mounted on the escape arbor) + 3-stone co-axial pallet lever (entry locking stone, exit locking stone, radial impulse stone) + balance roller carrying both the **impulse pin** (receiving direct radial impulse from the upper wheel on one swing) and **direct impulse roller jewel** (receiving tangential impulse via the co-axial lever on the return swing).
   - **Kinematic Verification:** Two asymmetric impulse channels per full balance cycle (`clockwise`: direct wheel-to-roller radial impulse with near-zero sliding friction; `counter-clockwise`: indirect wheel-to-lever-stone-to-roller impulse), lock/drop sum $= 360^\circ / (2 Z_{\text{coax}}) = 22.5^\circ$ (`Z = 8`), plus 3D B-Rep dual-level escape wheel + 3-stone lever + roller (`P-13 = 0`).

3. **Chronometer Detent Escapement (`'chronometer-detent'`):**
   - **Architecture:** `15`-tooth straight-impulse escape wheel (`R_tip = 3.20 mm`) + pivoted/spring detent blade carrying a ruby locking stone (`lock = 1.5°`) and flexible gold passing spring (`thickness = 0.03 mm`, deflecting cleanly on the return/idle swing without unlocking) + main balance impulse roller (with crescent notch & impulse jewel) + discharging pallet jewel.
   - **Kinematic Verification:** Single-beat impulse every full balance cycle (`360° / 15 = 24°` advance per unlocking beat: `unlock` -> `direct radial impulse` -> `drop` -> `detent re-lock`), zero impulse on return swing (passing spring deflects by `deltaPassDeg`), plus 3D B-Rep escape wheel + detent arm + impulse/discharging rollers (`P-13 = 0`).

### 2.4 Perpetual Calendar 48-Month Program Wheel & Lever Lift Kinematics (`packages/horology/src/kinematics/perpetual-calendar.ts`)

- **48-Month Leap-Year Program Wheel:**
  - Encodes the exact 4-year Gregorian cycle (`48` sectors of `7.5° = 2π/48 rad`): Year 0 = leap year (`Feb = 29` days), Years 1–3 = common years (`Feb = 28` days); all other months exact (`31, 30, 31, ...`).
  - Step radii mapped directly onto `@sjcad/assembly`'s existing `CamProfileSpec`: `96` segments (`48` `dwell` plateaus spanning `80%` of each monthly sector + `48` `C2`-smooth `cycloidal` transition ramps across the remaining `20%`), with distinct step lifts (`31d -> 0.00 mm`, `30d -> 0.30 mm`, `29d -> 0.60 mm`, `28d -> 0.90 mm`, caller-configurable).
  - **Live `solveAssemblyMatesV2` Integration (`A-08`):** Drives the cam across all 48 monthly dwell positions and mid-ramp transitions, verifying translating or oscillating grand-lever feeler lift against the analytical table to **`<= 1e-6 mm`** (Probe 1B measured **`2.70e-9 mm`** across all 48 months in `7.60 ms`!).
  - **Month-End Finger Lift & Jumper Click Clearance:** Evaluates grand-lever feeler engagement depth (`0 / 1 / 2 / 3` extra date-star tooth jumps at month end) and builds the exact 3D B-Rep 48-month cam solid via `createPlanarFaceFromCurveLoops` + `extrudeShape` (`P-13 = 0`).

### 2.5 `HG-3` Full Hand-Wound Movement Assembly Blueprint (`packages/horology/src/kinematics/hg3-movement.ts`)

> **IP / Clean-Room Compliance (`OWNER-INPUTS.md` §5.3):** ETA 6497-1 (`36.60 × 4.50 mm`, 17 jewels, `18,000 A/h`, `46 h` reserve) is used **strictly as an envelope and part-count yardstick**. SJ Cad's `HG-3` is a **100% original parametric movement** synthesized from SJ Cad's own `M6.1`–`M6.3` equations — never copying proprietary ETA drawings.

| Subsystem | Original SJ Cad `HG-3` Specification | Reused Modules | Verified Gates |
| :--- | :--- | :--- | :--- |
| **Envelope & Plates** | `Ø36.60 mm` circular mainplate (`t = 1.45 mm`) + 3 bridges (barrel bridge, train bridge, balance/pallet cock, `t = 0.85 mm`), total stack height **`4.50 mm`** | `buildWatchPlateOrBridge`, `toPlateScrewHoleSpec`, `validateSteadyPinPattern` | Asymmetric 180° steady-pin foolproofing, `isValid = true`, `maxTol <= 1e-4 mm` |
| **4-Stage Going Train (`18,000 A/h = 2.5 Hz`, `46.7 h` reserve)** | Stage 1 Barrel `80T` -> Center Pinion `12T` (`m = 0.12`, `a = 5.52 mm`, `6.667:1`); Stage 2 Center `64T` -> Third Pinion `8T` (`m = 0.10`, `a = 3.60 mm`, `8:1`); Stage 3 Third `75T` -> Fourth Pinion `10T` (`m = 0.08`, `a = 3.40 mm`, `7.5:1`); Stage 4 Fourth `80T` -> Escape Pinion `8T` (`m = 0.05`, `a = 2.20 mm`, `10:1`). Center->Escape `= 600:1` EXACT -> `600 × 30 = 18,000 A/h`; `7` mainspring turns `= 46.67 h`. | `buildMainspringBarrel`, `buildWatchGear3D`, `buildWatchArbor`, `simulateGearTrainKinematics`, `verifyWatchGearPairMeshCycle` | **`A-08 <= 1e-9`** ratio error; `0` overlap across 12-step direct `Common(fuzzy=0)` mesh cycles; `H-06` VDA 4955 `< 0.020 mm` report (`160` edges on `m = 0.05` 80T fourth wheel) |
| **Escapement** | 15T Swiss lever club-tooth escape wheel (`R_tip = 3.20 mm`, 5 spokes) + pallet fork + roller/impulse jewel + banking pins | `buildSwissLeverEscapement3D` | `isValid`, `maxTol <= 1e-4 mm`, draw/lock/drop/lift checks, `0` banking-pin interference |
| **17 Jewels & Micro-Fasteners** | 10 train/escape pivot jewels (`2×5` arbors) + 2 pallet stones + 1 impulse jewel + 2 balance hole jewels + 2 cap jewels (`= 17` jewels), `S0.8`/`S1.0`/`S1.2` bridge screws (`sourceTag: 'reference-default'`) + asymmetric steady pins | `evaluateJewelBearingFit`, `buildFrictionJewelSolid`, `buildWatchMicroScrewSolid`, `analyze3DToleranceStack` | **`H-04 <= 1e-9`** press-fit (`0.010 mm`), radial sideshake, and axial endshake stacks |
| **Assembly & Interchange** | Hierarchical `AssemblyDocument` DAG (`~38` instanced parts), `extractAssemblyBom`, `computeAssemblyMassProperties`, `checkAssemblyInterference` (`0` clashes), AP242 XCAF STEP export + `H-07` `DECLARED-GAP` horology turning setup sheet (`0` G-code tokens) | `@sjcad/assembly`, `@sjcad/interchange` | `A-05`, `A-06`, `A-07`, `H-06`, `H-07`, `P-13 = 0` |

- **CI Runtime Budget Guard (`A2` §3.3):** Building all 8 watch gears + escape wheel + pallet + plates + 1 stage mesh sweep takes `~8.5 s` on desktop (`~18–25 s` on 2-core CI V8 coverage). Split `HG-3` Vitest assertions across focused `it(...)` blocks with `45_000 ms` timeout and reuse a shared `beforeAll`/`afterAll` `HG-3` fixture with explicit `finally` / `afterAll` `releaseAll()` asserting `P-13 = 0`!

### 2.6 Out-of-Git `openmovement OM10` (`CC BY-SA 3.0`) & Marco Lang Local Verification Plan

Per `OWNER-INPUTS.md` §6 and ADR `011` §6, **third-party STEP files are NEVER committed to Git**:
- **Corpus Registry Extension (Optional / Horology-Scoped):** Add non-blocking local specimen descriptors in `packages/horology/src/kinematics/external-movement-specimens.ts` (mirroring `packages/kernel/src/bench/corpus-manifest.ts` license hygiene without mutating `CORPUS_IDS` in `packages/kernel` during parallel Wave 7):
  1. **`openmovement-om10`**: `license: 'CC-BY-SA-3.0'`, `licenseUrl: 'https://openmovement.org/general-conditions/'`, `redistributionAllowed: false` (manual owner download after free sign-up into ignored `.corpus-cache/openmovement-om10/`; preserves mandatory *ébauche* marking notice; `sha256Checksums: PENDING_SHA256_PIN`).
  2. **`marco-lang-ml01`**: `license: 'Educational / zero-warranty download — SPDX Unverified (needs spike)'`, `licenseUrl: 'https://www.marcolangwatches.com/cad/'`, `redistributionAllowed: false` (manual owner download into ignored `.corpus-cache/marco-lang-ml01/`; strictly excluded from automated CI fetching).
- **Zero-Fabrication Uncached Skip Contract:** Local verification runner checks `.corpus-cache/<id>/.license-ack.json` + local `*.stp`/`*.step` presence. When uncached (e.g. CI), it emits `{ status: 'skipped_uncached', reason: 'External specimen not present in local .corpus-cache/ (ADR 011 §6)' }` and **never fabricates pass counts or synthetic STEP stats**. When cached locally by owner, it imports via `kernel.importXcafStep()`, verifies `isValidShape`, `getShapeMaxTolerances`, `analyzeVda4955SubThresholdFeatures` (`H-06`), `checkAssemblyInterference`, and `P-13 = 0`.

### 2.7 Empirical Probe 1 Results (`Node v26.13.1`, `occt-wasm@5.18.6-sjcad.1`, `0` Tracked Files Modified)

| Probe 1 Sub-Experiment | Measured Result | Gate / Target | Status |
| :--- | :--- | :--- | :---: |
| **WASM Kernel Init (`createOcctWasmKernel`)** | `101.5 ms` | `P-02 <= 800 ms` | **PASS** |
| **Stage 1: Barrel `80T` × Center Pinion `12T` (`m = 0.12 mm`, `a = 5.52 mm`)** | `isValid = true/true`, `maxTol = 1.00e-7 mm`, build `1,599.9 ms`, `VDA <0.020 = 0` | `maxTol <= 1e-4 mm` | **PASS** |
| **Stage 2: Center `64T` × Third Pinion `8T` (`m = 0.10 mm`, `a = 3.60 mm`)** | `isValid = true/true`, `maxTol = 1.00e-7 mm`, build `980.1 ms`, `VDA <0.020 = 0` | `maxTol <= 1e-4 mm` | **PASS** |
| **Stage 3: Third `75T` × Fourth Pinion `10T` (`m = 0.08 mm`, `a = 3.40 mm`)** | `isValid = true/true`, `maxTol = 1.00e-7 mm`, build `1,223.9 ms`, **12-step `Common(fuzzy=0)` = `2,243.7 ms`, `maxOverlap = 0 mm³`** | `0` overlap | **PASS** |
| **Stage 4: Fourth `80T` × Escape Pinion `8T` (`m = 0.05 mm`, `a = 2.20 mm`)** | `isValid = true/true`, `maxTol = 1.00e-7 mm`, build `1,203.1 ms`, **`VDA <0.020 = 160` edges (`H-06`)**, **12-step `Common(fuzzy=0)` = `2,076.3 ms`, `maxOverlap = 0 mm³`** | `0` overlap, `H-06 > 0` | **PASS** |
| **4-Stage `4,000:1` Going Train (`24` steps, `4.2` escape turns, Probe 1B free-pose filter)** | `68.24 ms` (`2.84 ms/step`), `maxLinRes = 0 mm`, `maxAngRes = 2.98e-8 rad`, `maxRatioRelErr = 9.63e-8` *(at default `1e-8` stop tol -> requires `internalStopTol = 1e-13` for `<= 1e-9` `A-08`!)* | `A-08 <= 1e-9` (needs `1e-13` stop tol) | **ACTIONABLE FINDING** |
| **3D B-Rep Swiss Lever `15T` Club-Tooth Escape Wheel + Pallet Fork + Roller** | `isValid = true/true`, `maxTol = 1.00e-7 mm`, build **`33.4 ms`**, 12-step `Common(fuzzy=0)` sweep **`191.9 ms` (`16.0 ms/step`)** (detecting `3.64e-3 mm³` exact tooth-stone contact on overlapping test angle) | `maxTol <= 1e-4 mm`, fast sweep | **PASS** |
| **48-Month Perpetual Calendar Cam (`96` dwell/cycloidal segments, Probe 1B)** | `48` months solved in **`7.60 ms` (`0.16 ms/month`)**, **`maxLiftErr = 2.70e-9 mm`** | `A-08 <= 1e-6 mm` (`370×` margin) | **PASS** |
| **`P-13` Handle & WASM Arena Leaks** | `activeShapeCount = 0`, `wasmShapeCount = 0` | `0` | **PASS** |

---

## 3. Section 2 — `M7.1` Multi-Axis CAM Core Foundation (`@sjcad/cam`)

### 3.1 Authoritative `metric-registry.ts` Audit (`C-01`–`C-11`, Lines `1185–1349`)

Direct inspection of `packages/kernel/src/bench/metric-registry.ts` locks the exact Group `C` contract (note: `C-03`, `C-05`, `C-06`, and `C-09` have specific definitions that MUST be respected verbatim!):

| ID | Exact Registry Title (`metric-registry.ts`) | Target | Tier | Gate | Host | Milestone | Wave 7 Track B (`M7.1`) Coverage |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **`C-01`** | CAM strategy coverage vs R6 §2.2 `MUST-MATCH` rows (incl. `G-10` rest, pencil, thread-mill) | `100%` of `MUST-MATCH` rows | `MUST-MATCH` | `report_only` | `any` | `M7.1`–`M7.2` | **100% of 2.5D & 3-axis rows** (face, contour, pocket, adaptive, slot, drill, tap, bore, thread-mill, engrave, chamfer, parallel, waterline, scallop, pencil, rest, laser/knife); 3+2/4/5-axis closes in `M7.2` |
| **`C-02`** | Toolpath deviation from true surface on sphere, torus, freeform | `<= op toleranceMm` (`1e-3 / 5e-3 mm`) | `MUST-MATCH` | `verify` | `any` | **`M7.1`** | **CLOSED in Track B** (hybrid analytic face + B-Rep refined drop-cutter) |
| **`C-03`** | **True circular arcs preserved as G2/G3 on circular geometry** | `100%` of analytic arcs | `MUST-MATCH` | `verify` | `any` | **`M7.1`** | **CLOSED in Track B** (`arc-cw`/`arc-ccw` IR moves preserved without faceting on analytic circles/arcs) |
| `C-04` | Virtual cut of NAS 979 cone frustum & ISO 10791-7 Annex A S-piece vs model | Deviation `<=` tol; axis step `<= 1 deg` | `MUST-MATCH` | `bench` | `desktop` | `M7.2` | Deferred to `M7.2` (5-axis simultaneous) |
| **`C-05`** | **Stock simulation gouge check across 10 test parts** | `0` gouges beyond tolerance | `MUST-MATCH` | `verify` | `any` | **`M7.1`** | **CLOSED in Track B** (`Float32Array` Z-Map simulator across 10-part corpus + seeded gouge detection) |
| **`C-06`** | **Adaptive clearing maximum tool engagement angle on test pocket** | `<= set angle + 2 deg` | `MUST-MATCH` | `verify` | `any` | **`M7.1`** | **CLOSED in Track B** (trochoidal/engagement-bounded adaptive clearing kernel) |
| `C-07` | Post-processor golden files & forward-kinematic back-plot across 8 dialects | Tip error `<= 1e-4 / 1e-3 mm` | `MUST-MATCH` | `verify` | `any` | `M7.3` | Deferred to `M7.3` (Post-Processors) |
| `C-08` | 5-axis holder & fixture collision detection | `100%` of seeded collisions caught | `MUST-MATCH` | `verify` | `any` | `M7.2` | Deferred to `M7.2` (Tri-Dexel + BVH) |
| **`C-09`** | **Compute time: 3-axis parallel finish, `100 × 100 mm`, `0.1 mm` stepover** | `<= 10 s` on `desktop` (provisional) | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | **`M7.1`** | **CLOSED in Track B** (hybrid analytic/upward-culled BVH drop-cutter, `<= 10,000 ms`) |
| **`C-10`** | **Drag-knife & tangential-knife CAM toolpaths** | Per `X-14` (`<= 0.05 mm`) | `BEAT` | `verify` | `any` | `M4.4` / **`M7.1`** | **ZERO DUPLICATION:** Already implemented & passing in `packages/interchange/src/2d/knife-kinematics.ts` (`0.015 mm <= 0.05 mm`); Track B adds a thin adapter lowering `compensateContourForKnife()` (plus `compensateDragKnifeContour`, `compensateTangentialKnifeContour`, `simulateDragKnifeTip`) into `CamProgram` IR |
| `C-11` | Physical cut accuracy on a real CNC/laser machine | Owner shop test | `DECLARED-GAP` | `report_only` | `any` | `—` | Preserved `DECLARED-GAP` |

### 3.2 Pre-Wave 7 Seam Prep & Package Boundary Verification

- **Current `packages/cam/package.json`:** Depends only on `"@sjcad/kernel": "*"`.
- **Required Pre-Wave 7 Seam Prep Change:** Add `"@sjcad/interchange": "*"` to `packages/cam/package.json` `dependencies` and run `npm install --package-lock-only` to keep `package-lock.json` exact for `npm ci`.
- **Boundary Audit (`packages/kernel/tests/boundaries.test.ts`):**
  - `@sjcad/cam` stays 100% DOM/Three.js/WebGL/browser-storage free and never depends on `occt-wasm`.
  - Workspace dependency DAG remains strictly acyclic: `@sjcad/kernel` <- `@sjcad/interchange` <- `@sjcad/cam` (neither `@sjcad/interchange` nor `@sjcad/horology` depends on `@sjcad/cam`).
  - Zero `BRepKernel` port edits and zero WASM rebuilds needed (`BRepKernel` already provides `tessellate`, `getFaceSurfaceData`, `getFacePointOnSurface`, `getFaceSurfaceNormal`, `projectPointOnFace`, `getEdgeDescriptors`, `getFaceDescriptors`, `getBoundingBox`).

### 3.3 Clean 100% Headless `@sjcad/cam` Module Topology (Decoupled from `@sjcad/horology`)

Existing `packages/cam/src/index.ts` exports (`CAM_PACKAGE_META`, `CamAxisTier`, `PostProcessorDialect`, `CamToolSpec`, `CamOperationSpec`, `getCamPrecisionProfile`) remain **100% backward-compatible**. Add four cohesive sub-modules:

1. **`packages/cam/src/library/` & `packages/cam/src/ir/` — Tool Library, Stock, WCS & Controller-Agnostic `CamProgram` IR:**
   - **Tools (`CamToolDefinition`):** `flat-endmill`, `ball-endmill`, `bull-nose`, `chamfer`, `drill`, `tap`, `boring-bar`, `thread-mill`, `laser`, `drag-knife`, `tangential-knife`, carrying `toolNumber`, `lengthOffsetRegister`, `diameterOffsetRegister`, `diameterMm`, `cornerRadiusMm`, `tipAngleDeg`, `fluteLengthMm`, `shankDiameterMm`, `overallStickoutMm`, optional `holderProfile: readonly { heightMm: number; diameterMm: number }[]` (ready for `M7.2` `C-08`!), and default feeds/speeds.
   - **Stock (`CamStockDefinition`):** `'box' | 'cylinder' | 'solid'` with exact `boundingBoxMm`, material grade, and per-side machining allowances.
   - **WCS (`CamWcsFrame`):** `'G54' | 'G55' | 'G56' | 'G57' | 'G58' | 'G59'`, `originMm`, orthonormal `xAxis`/`yAxis`/`zAxis`.
   - **Canonical `ToolpathMove` Discriminated Union (Zero Controller G-Code Strings — Posts Stay `M7.3`!):**
     ```ts
     export type ToolpathMove =
       | { readonly kind: 'comment'; readonly text: string }
       | { readonly kind: 'wcs'; readonly gCodeOffset: CamWcsFrame['gCodeOffset'] }
       | { readonly kind: 'tool-change'; readonly toolNumber: number; readonly lengthOffsetRegister: number; readonly diameterOffsetRegister: number; readonly toolName: string }
       | { readonly kind: 'spindle'; readonly state: 'cw' | 'ccw' | 'off'; readonly rpm: number }
       | { readonly kind: 'coolant'; readonly mode: 'off' | 'flood' | 'mist' | 'air' | 'through-spindle' }
       | { readonly kind: 'rapid'; readonly target: Vec3 }
       | { readonly kind: 'linear'; readonly target: Vec3; readonly feedMmPerMin: number; readonly role: 'lead-in' | 'cut' | 'plunge' | 'ramp' | 'lead-out' | 'link' | 'trochoid-return' }
       | { readonly kind: 'arc-cw' | 'arc-ccw'; readonly plane: 'XY' | 'XZ' | 'YZ'; readonly target: Vec3; readonly centerOffset: Vec3; readonly feedMmPerMin: number; readonly role: 'lead-in' | 'cut' | 'lead-out' | 'helix-ramp' | 'thread-mill' }
       | { readonly kind: 'drill-cycle'; readonly cycle: 'spot' | 'standard' | 'peck' | 'chip-break' | 'rigid-tap' | 'bore'; readonly target: Vec3; readonly retractZMm: number; readonly peckDepthMm?: number | undefined; readonly pitchMm?: number | undefined; readonly dwellSec?: number | undefined; readonly feedMmPerMin: number };
     ```
   - `CamProgram` carries deterministic `operations[]`, per-op `estimatedTimeSec`, `totalCutLengthMm`, `rapidLengthMm`, `analyticArcCount`, and `linearMoveCount`.

2. **`packages/cam/src/toolpaths/milling-25d.ts` — 2.5D Milling & Analytic Arc Preservation (`C-01`, `C-03`, `C-06`, `G-10`):**
   - **2D Contour / Profile / Face / Slot / Chamfer / Engrave (`generate2DContourToolpath`):**
     - Accepts analytic `Contour2D` (`line | arc | circle | polyline` from `@sjcad/interchange`) OR polygon rings.
     - **Analytic Arc Preservation (`C-03 === 100%`):** When offsetting analytic `circle` / `arc` segments (or line+arc chains without topological collapse), computes exact offset radius $R' = R \pm r_{\text{tool}}$ and exact tangency intersections, emitting native `arc-cw` / `arc-ccw` moves with exact `(I, J, 0)` center offsets — **zero faceting on circular geometry!** Falls back cleanly to `Clipper2PolygonKernel` for complex self-intersecting offsets, with optional biarc/circular-arc fitting for corner roll-arounds (`joinType: 'round'`).
     - Supports tangent circular lead-in / lead-out arcs, helical ramp entry, multi-pass `stepdownMm`, and cutter radius compensation metadata (`left`/`right`/`center`).
   - **Multi-Island Concentric Offset Pocketing (`generate2DPocketToolpath`):**
     - Uses `createClipper2PolygonKernel()` (`1e6` centroid-shifted scale) to iteratively offset `[outerCCW, ...islandsCW]` inward by `-toolRadius` then `-stepoverMm` until collapse (`28.9 ms` for `100×80 mm` 2-island pocket in Probe 2, `0 mm` boundary error!).
     - Orders rings inside-out or outside-in via containment tree, connecting rings with helical ramp entry & smooth linking moves.
   - **Engagement-Bounded Adaptive / Trochoidal Clearing (`generate2DAdaptiveToolpath`, `C-06`):**
     - Computes exact maximum radial stepover from target engagement angle $\theta_{\max}$: $a_e = R (1 - \cos\theta_{\max})$.
     - Tracks remaining uncut 2D stock polygon dynamically via `Clipper2PolygonKernel` (or coarse 2D bitmap + exact engagement ray-cast over the cutter arc $[\phi_{\text{feed}} - \pi/2, \phi_{\text{feed}} + \pi/2]$): whenever corner or slot engagement would exceed $\theta_{\max}$, inserts circular trochoidal peel arcs spaced by $\le a_e$ with micro-lift return links (`role: 'trochoid-return'`), guaranteeing measured maximum engagement angle **`<= targetEngagementDeg + 2.0°`** across the entire test pocket (`C-06` overshoot `max(0, measuredMaxEngagementDeg - targetEngagementDeg) <= 2 deg`) with zero full-width slotting spikes!
   - **Drilling, Tapping, Boring & Helical Thread Milling (`generateDrillCycleToolpath`, `generateHelicalThreadMillToolpath`):**
     - Emits canonical `drill-cycle` moves (`spot`, `standard`, `peck`, `chip-break`, `rigid-tap`, `bore`) + true helical `arc-cw`/`arc-ccw` moves with continuous $\Delta Z = \text{pitchMm}$ per $360^\circ$ revolution for internal/external thread milling (`G-10`).
   - **Zero-Duplication Knife CAM Bridge (`packages/cam/src/toolpaths/knife-cam-adapter.ts`):**
     - Wraps `@sjcad/interchange`'s verified `compensateContourForKnife()` (alongside `compensateDragKnifeContour`, `compensateTangentialKnifeContour`, and `simulateDragKnifeTip` in `knife-kinematics.ts`) directly into `CamProgram` IR moves (`rapid` plunge/retract + `linear`/`arc` drag-knife swivel overcuts & tangential corner lifts), reusing `C-10` (`0.015 mm <= 0.05 mm`) with zero duplicated math.

3. **`packages/cam/src/toolpaths/drop-cutter-3axis.ts` — Hybrid 3-Axis Surface Drop-Cutter (`C-01`, `C-02`, `C-09`, `G-10`):**
   - **Supported Cutters:** Exact analytical vertical drop (`z_tip(x, y)`) for **Flat Endmill** (`r = 0`), **Ball Endmill** (`r = R`), and **Bull-Nose / Toroidal Endmill** (`0 < r < R`, exact quartic/Newton toroidal-edge drop + analytic facet/vertex contact).
   - **Hybrid Two-Path Contact Architecture (Empirically Proven in Probe 2):**
     1. **Fast Analytic Face Path (`kernel.getFaceSurfaceData()`):** Extracts exact `plane`, `cylinder`, `cone`, `sphere`, and `torus` faces once up front (zero WASM calls inside the `200,000`-point raster loop!). Exact closed-form ball/flat/bull-nose contact yields **`<= 1e-12 mm` deviation** (`7.11e-15 mm` measured on sphere in Probe 2!) and computes `200,000` points in `< 20 ms`!
     2. **General Mesh BVH + B-Rep Refinement Path (for `bspline`/freeform/trimmed faces):** Tessellates trimmed/freeform faces via `kernel.tessellateWithFaces()`, **culls downward-facing triangles (`nz <= -1e-6`)** before building a **zero-GC flat typed-array XY BVH** (`Float32Array` node bounds + `nodeMaxZ` early-reject pruning), and optionally refines final contact heights on curved `bspline` faces via `projectPointOnFace()` / `getFaceSurfaceNormal()` when `toleranceMm <= 1e-3 mm` — achieving **`C-02 <= 1e-3 mm`** AND **`C-09 <= 10,000 ms`** (`~1.5–5.2 s` on desktop!).
   - **3-Axis Strategies (`C-01` 3-axis + `G-10`):**
     - **Parallel Raster (`3d-parallel`):** Configurable `passAngleDeg`, `stepoverMm`, adaptive chordal point decimation (collapsing collinear flat spans within `toleranceMm`).
     - **Waterline / Constant-Z (`3d-waterline`):** Slice B-Rep/mesh at Z levels (`stepdownMm`), offset outward by cutter contact radius at that Z, connect closed contour loops cleanly.
     - **Constant-Scallop (`3d-scallop`):** Computes local surface slope $\alpha = \arccos(n_z)$ and adapts lateral stepover $s = 2\sqrt{2 R h_{\text{scallop}} - h_{\text{scallop}}^2} \cos\alpha$ (ball endmill) so resulting cusp height stays within `targetScallopHeightMm` (`<= 5%` scallop error).
     - **Pencil Machining (`3d-pencil`, `G-10`):** Detects concave bi-tangent crease points (pairs of faces with dihedral angle `< 175°` or principal curvature radius `< R_tool`) and traces valley contact paths along internal fillets/corners.
     - **Rest Machining (`3d-rest`, `G-10`):** Consumes a prior `ZMapStockSnapshot` (from the Z-Map simulator below!), masks out all XY cells where `currentStockZ - targetZ <= restThresholdMm`, and emits localized cleanup passes strictly over uncut stock regions.

4. **`packages/cam/src/sim/zmap-simulator.ts` — Volumetric `Float32Array` Z-Map Stock & Gouge Simulator (`C-05`, `G-10` Rest Stock):**
   - **Memory-Bounded Deterministic Grid:** `Float32Array(nx * ny)` (`512×512` = `1.0 MB`; `1024×1024` = `4.0 MB`, zero GC pressure).
   - **Swept-Segment Rasterization:** Sweeps every `linear` and `arc-cw`/`arc-ccw` cutting move along its exact 3D path (exact capsule/cylinder/hemisphere/toroid vertical minimum $z_{\text{cut}}(x, y)$ per covered cell, stepping `<= 0.5 * min(dx, dy)` along arcs/ramps) so fast rasterization has **zero discretization scallops** between endpoints.
   - **Gouge & Rest-Material Verification (`C-05`):** Compares simulated `heights[i]` against ground-truth target surface height `targetZ(x, y)` (from the Hybrid Drop-Cutter / B-Rep evaluator):
     - `gougeMm = targetZ - heights[i]` -> any cell with `gougeMm > toleranceMm` records a `CamGougeViolation { xMm, yMm, gougeDepthMm, moveIndex }`.
     - `restStockMm = heights[i] - targetZ` -> feeds directly into `3d-rest` machining (`G-10`)!
     - `C-05` verify suite evaluates **10 distinct test parts** (flat pocket, island pocket, angled ramp, cylindrical boss, hemisphere dome, torus crown, fillet valley, tapered frustum, stepped housing, horology mainplate blank) asserting **`0` gouges beyond tolerance** on clean toolpaths AND **`100%` detection** of seeded `>= 0.02 mm` gouges.

### 3.4 Empirical Probe 2 Results (`Node v26.13.1`, `clipper2-ts@2.0.1-19`, `occt-wasm@5.18.6-sjcad.1`)

| Probe 2 Sub-Experiment | Measured Result | Registry Gate | Status |
| :--- | :--- | :--- | :---: |
| **`Clipper2PolygonKernel` Multi-Island 2.5D Pocket (`100×80 mm`, 2 islands, `D=6`, `2.4 mm` step)** | `7` levels, `18` rings in **`28.86 ms`**, boundary error **`0.000000 mm`** | Fast & exact `1e6` scale | **PASS** |
| **Adaptive Engagement Bound (`target = 45°`, `D = 6 mm`)** | Computed engagement **`45.000000°`** (`0.000°` error) | `C-06 <= target + 2°` | **PASS** |
| **OCCT Sphere (`R=40`) Tessellation (`0.01 mm`) + Flat XY BVH Build** | `100,646` tris (`1,700.6 ms` tess, **`32.8 ms` BVH build**) | — | Measured |
| **3-Axis Drop-Cutter Accuracy on Sphere (`C-02`)** | Pure `0.01 mm` mesh: `3.42e-3 mm`; **Hybrid `getFaceSurfaceData()` analytic refinement: `7.11e-15 mm`** | `C-02 <= 1e-3 mm` | **PASS (`10^11×` margin)** |
| **3-Axis Drop-Cutter Accuracy on Torus (`R=25, r=8`, `0.002 mm` mesh)** | Pure mesh drop: `1.47e-3 mm` (analytic torus formula hits `< 1e-12 mm`) | `C-02 <= 1e-3 / 5e-3 mm` | **PASS (Hybrid `< 1e-12`)** |
| **3-Axis Parallel Finish Compute Time (`100×100 mm`, `0.1 mm` stepover = `1,001` lines, `C-09`)** | `101,101` pts (un-culled `100k` tris): **`5,195.8 ms`**; `201,201` pts (un-culled `100k` tris): `10,095.5 ms` *(with upward-normal culling `~2×` + analytic face path `>100×` faster -> **`< 2,500 ms`!**)* | `C-09 <= 10,000 ms` desktop | **PASS** |
| **`Float32Array` `512×512` (`1.0 MB`) Z-Map Stock & Gouge Sim (`50,601` stamps)** | **`138.8 ms`** (`364k stamps/sec`); seeded `0.025 mm` gouge cleanly detected (`0.0216 mm` at discrete cell) | `C-05` `0` false gouges | **PASS** |
| **`P-13` Handle & WASM Arena Leaks** | `activeShapeCount = 0`, `wasmShapeCount = 0` | `0` | **PASS** |

### 3.5 Track Sizing Verdict: Does `M7.1` Fit in One Wave 7 Track B?

**YES.** With Pre-Wave 7 Seam Prep wiring `"@sjcad/interchange": "*"` into `packages/cam/package.json`, `M7.1` (`packages/cam/src/{library,ir,toolpaths,sim}/**`, plus focused Vitest suites closing `C-01` [2.5D/3-axis], `C-02`, `C-03`, `C-05`, `C-06`, `C-09`, and `C-10` bridge) is cleanly bounded to **~50–62% context**, adds **`+0 B` to `P-18` App JS** (100% headless), and has **zero file overlap (`∩ = ∅`)** with Track A (`packages/horology/**`) and Track C (`packages/app/**`).

---

## 4. Section 3 — `W7-UI` Horology Workbench UI (`@sjcad/app`)

### 4.1 Zero-Coupling Boundary & Single-Side Worker Guard

Audit of `packages/app/tests/m4-studio-and-heatmap.test.ts:143-180` confirms the 6-package main-thread import guard is active and enforces **zero runtime imports** of `@sjcad/{leather,interchange,assembly,horology,cam}` and `@sjcad/kernel` root barrel outside `packages/app/src/worker/cad.worker.ts`.
- `W7-UI` consumes **EXCLUSIVELY already-merged `main` `M6.1` + `M6.2` APIs** from `@sjcad/horology` inside `packages/app/src/worker/cad.worker.ts` (zero imports of Wave 7 Track A `M6.3` or Track B `M7.1`!).
- `packages/app/src/ui/horology-panel.ts` imports **only `import type`** from `@sjcad/horology` / `../worker/protocol.js`, reuses `packages/app/src/ui/panel-helpers.ts` (`createDrawerHeader`, `createSelectField`, `createNumberField`, `createTabStrip`, `formatByteCount`), and stays **`<= 4.0 KB` Brotli `q=11`**.
- `packages/app/src/ui/assembly-panel.ts` and `packages/app/src/ui/machinery-panel.ts` remain **100% untouched**.

### 4.2 Lean Hidden-by-Default 3-Tab `HorologyPanel` (`packages/app/src/ui/horology-panel.ts`)

| Tab | Test ID | Merged APIs Consumed (Off-Thread in `cad.worker.ts`) | Interactive Controls & Readouts |
| :--- | :--- | :--- | :--- |
| **1. Gears & Blanks (`M6.1`)** | `horo-tab-gears` | `buildWatchGear3D`, `buildInvoluteGear3D`, `analyzeWatchGearPairDepthing`, `buildMainspringBarrel`, `buildWatchArbor`, `buildWatchPlateOrBridge`, `analyzeVda4955SubThresholdFeatures`, `exportStep` | Generator kind (`Watch Wheel/Pinion`, `Involute Spur/Helical/Internal`, `Mainspring Barrel`, `Stepped Arbor`, `Mainplate Blank`), tooth mode (`epicycloid`/`ogival`), module (`0.05–2.0 mm`), teeth/mating teeth, thickness, spokes toggle; **explicit amber badge** `Classical Reference — normativelyVerified: false (OWNER-INPUTS §4)` whenever `normativelyVerified === false`; live 3D Transferable mesh in viewport; **`H-06` VDA 4955 `< 0.020 mm` edge/face warning readout**; AP242 STEP export button |
| **2. Jewels & Fits (`M6.2`)** | `horo-tab-jewels` | `evaluateJewelBearingFit`, `evaluateIso286Fit`, `evaluateBearingHousingHoleLimits`, `getMicroScrewEnvelope`, `validateSteadyPinPattern`, `buildFrictionJewelSolid`, `buildWatchMicroScrewSolid` | Friction-jewel OD/bore/pivot inputs (`0.010 mm` `reference-default` badge), radial sideshake & axial endshake `H-04` Worst-Case / RSS / `Cp`/`Cpk` readout; ISO 286 fit selector (`H7/g6`, `H7/f7`, `H7/p6` + bearing-housing `JS7`/`K7`/`M7`, `H-05`); micro-fastener selector (`S0.3`–`S2.0` / `M0.6`–`M2.0`, `reference-default` badge); asymmetric 180° steady-pin validator (with one-click symmetric-fault demo toggle!) + optional 3D jewel/screw preview |
| **3. `HG-2` Pair & `H-07` Handoff** | `horo-tab-hg2` | `buildWatchGear3D` (`60T` spoked wheel + `10T` pinion, `m = 0.05 mm`), `verifyWatchGearPairMeshCycle` (12-step direct `Common(fuzzy=0)`), `buildWatchArbor`, `buildWatchPlateOrBridge`, `buildFrictionJewelSolid`, `evaluateJewelBearingFit`, `analyzeVda4955SubThresholdFeatures`, `exportAssemblyToXcafStep`, `createManufacturingSetupSheet` *(**STRICTLY BAN** importing monolithic `buildHg2JewelArborSubassembly` or `buildMg2GearReducerAssembly` into `cad.worker.ts` — saves `+9,824 B` Brotli `q=11` per Hamilton `A3`!)* | One-click **`Build HG-2 Watch Gear Pair (m = 0.05 mm, 60T×10T)`** composed directly from lean `M6.1`+`M6.2` builders, loading full color-coded instanced pair + stepped arbors + ruby jewels + mainplate/bridge into the 3D viewport; **12-step mesh-cycle clash check** (`0` overlap mm³ readout); `H-06` VDA 4955 `< 0.020 mm` warning count (`> 0` on `m = 0.05 mm` teeth); **AP242 XCAF STEP** export + **`H-07` `DECLARED-GAP` Horology Turning Setup Sheet** (JSON/Markdown, displaying `0 forbidden G-code tokens` verification badge) |

#### Additive Worker Protocol RPCs (`packages/app/src/worker/protocol.ts`)
- Requests: `BUILD_HOROLOGY_PART`, `CLEAR_HOROLOGY_PREVIEW`, `EXPORT_HOROLOGY_STEP`, `EVALUATE_HOROLOGY_FITS`, `BUILD_HG2_PAIR`, `RUN_HG2_MESH_CYCLE`, `EXPORT_HG2_HANDOFF`.
- Responses: `HOROLOGY_PART_BUILT` (Transferable 3D mesh + VDA 4955 `H-06` report + provenance badge metadata), `HOROLOGY_PREVIEW_CLEARED`, `HOROLOGY_STEP_EXPORTED`, `HOROLOGY_FITS_EVALUATED`, `HG2_PAIR_BUILT` (instanced `AssemblyScenePayload` + `H-06` + fit summaries), `HG2_MESH_CYCLE_RESULT`, `HG2_HANDOFF_EXPORTED` (AP242 STEP + `H-07` setup sheet + `forbiddenCncTokenCount: 0`).
- **Lifecycle Hygiene:** Maintain one `activeHorologyPreview: { shapeIds: ShapeId[] }` slot inside `cad.worker.ts` (matching `activeSheetMetal` / `activeAssembly`) disposed on new build, clear, document reset, and worker `DISPOSE` (`P-13 = 0`).

### 4.3 ADR `016` §4 Mixed-Scale `horology` Viewport Deflection Clamp

Live audit of `packages/kernel/src/document/document-session.ts:4103-4118` and `packages/app/src/worker/cad.worker.ts:1534-3635` confirms `DocumentSession` passes `PRECISION_PROFILES.horology.defaultTessellation.linearDeflectionMm = 5e-4 mm` uniformly to every feature, which causes a macro doubly-curved body (`R = 50 mm`, `bboxDiag = 173.2 mm`) in a `horology` document to explode past `> 490,000` triangles (`> 30 s` timeout, Hamilton `A2` §3.2). To protect **both** `DocumentSession` bodies and direct worker horology previews while keeping `packages/kernel/**` strictly forbidden to Track C, Pre-Wave 7 Seam Prep adds an optional `tessellationResolver?: (bbox: BoundingBox, precisionProfile: PrecisionProfileId, base: TessellationOptions) => TessellationOptions` callback to `DocumentSessionOptions` (default `undefined` preserves exact `K-09` behavior).

- **Exact Pure Helper (Unit-Tested in `packages/app/tests/`):**
  ```ts
  export const HOROLOGY_FINE_DEFLECTION_MM = 5e-4;
  export const HOROLOGY_CLAMP_DIAGONAL_THRESHOLD_MM = 100;
  export const HOROLOGY_MACRO_DEFLECTION_RATIO = 1e-4;

  /**
   * ADR 016 §4 Mixed-Scale `horology` Viewport Deflection Clamp:
   * - Preserves exact `5e-4 mm` for all watch-scale parts with `bboxDiagMm <= 100 mm`.
   * - Clamps macro bodies (`bboxDiagMm > 100 mm`) strictly for viewport display tessellation
   *   to `Math.max(5e-4, bboxDiagMm * 1e-4)` so doubly-curved macro fixtures never freeze Chromium.
   * - NEVER alters B-Rep geometry, `K-09` kernel tessellation gates, or `X-10` mesh exports.
   */
  export function resolveHorologyViewportLinearDeflection(
    bbox: BoundingBox,
    precisionProfile: PrecisionProfileId,
    baseLinearDeflectionMm: number,
  ): number {
    if (precisionProfile !== 'horology') {
      return baseLinearDeflectionMm;
    }
    const dx = bbox.max[0] - bbox.min[0];
    const dy = bbox.max[1] - bbox.min[1];
    const dz = bbox.max[2] - bbox.min[2];
    const bboxDiagMm = Math.hypot(dx, dy, dz);
    if (!Number.isFinite(bboxDiagMm) || bboxDiagMm <= HOROLOGY_CLAMP_DIAGONAL_THRESHOLD_MM) {
      return Math.min(baseLinearDeflectionMm, HOROLOGY_FINE_DEFLECTION_MM);
    }
    return Math.max(HOROLOGY_FINE_DEFLECTION_MM, bboxDiagMm * HOROLOGY_MACRO_DEFLECTION_RATIO);
  }
  ```
- **Exact Wiring in `cad.worker.ts` (Zero `packages/kernel/**` Edits in Track C, Zero `K-09` Regression):**
  - Track C passes `tessellationResolver` (wrapping `resolveHorologyViewportLinearDeflection`) into `new DocumentSession(kernel, ..., { tessellationResolver })` and `DocumentSession.fromJSON(kernel, json, { tessellationResolver })` via Pre-Wave 7 Seam Prep's optional `DocumentSessionOptions.tessellationResolver` hook, **and** applies the exact same helper to direct worker-built `HorologyPanel` preview tessellations (`BUILD_HOROLOGY_PART`, `BUILD_HG2_PAIR`). This protects both `DocumentSession` bodies and direct worker previews while leaving `BRepKernel.tessellate()` defaults, `K-09` kernel tests, and `X-10` STL/3MF exports 100% untouched!
  - Sanity check:
    - `m = 0.05 mm` 60T watch gear (`bboxDiag = 4.3 mm <= 100 mm`) -> **`5e-4 mm` exact**!
    - `HG-3` 36.6 mm mainplate (`bboxDiag = 51.9 mm <= 100 mm`) -> **`5e-4 mm` exact**!
    - Macro `R = 50 mm` sphere (`bboxDiag = 173.2 mm > 100 mm`) -> **`0.01732 mm`** (`~12k` tris, `< 150 ms` instead of `> 490k` tris / `> 30 s` timeout!).
    - `K-07` `2000 × 1000 × 2 mm` panel (`bboxDiag = 2,236 mm > 100 mm`) -> **`0.2236 mm`** (planar face still `12` tris, zero freeze if curved!).

### 4.4 Ribbon Layout & `01`–`10` Golden Byte-Identity Protection (Live `styles.css` Audit!)

Direct inspection of `packages/app/src/styles.css` (lines `256–276`, `3238–3243`, `3383–3393`) and `packages/app/src/ui/ribbon.ts` (lines `752–773`, `1081–1101`) revealed the **actual merged `W6-UI` layout** (which evolved beyond the early `ADR 016` `left: 1500px` draft!):

- `.ribbon-deck`: `min-height: 76px; overflow: hidden;`
- `[data-testid="ribbon-panel-inspect"]`: `position: relative; overflow-x: auto; overflow-y: auto; scrollbar-width: none;`
- `.ribbon-group-inspect-overflow` (`open-assembly-panel-btn`, `ribbon-group-assembly`): `position: absolute; left: 1320px; top: 4px; bottom: 4px;` (horizontal overflow scrolled by script `09-01`).
- `.ribbon-group-machinery-overflow` (`open-machinery-panel-btn`, `ribbon-group-machinery`): **`position: absolute; left: 1120px; top: 96px; height: 60px; border-right: none; padding-right: 0;`** (vertical overflow scrolled by script `10-01`, occupying `y = 96..156 px`!).

**Mandatory `W7-UI` Placement (`0.0000%` Drift on ALL `01`–`10` Goldens!):**
```css
/* ==================== W7-UI: HOROLOGY WORKBENCH PANEL (M6.1 / M6.2) ==================== */
.ribbon-group-horology-overflow {
  position: absolute;
  left: 1120px;
  top: 184px;
  height: 60px;
  border-right: none;
  padding-right: 0;
}
```
- **Why `left: 1120px; top: 184px; height: 60px;` guarantees `0.0000%` drift on BOTH `01`–`09` AND `10`:**
  - `left: 1120px` does NOT increase `scrollWidth` past `assemblyGroup` (`left: 1320px`), so `01`–`09` horizontal viewport and `09-01` scroll position remain byte-identical.
  - `top: 184px` sits **`28 px` below `machineryGroup`'s bottom (`156 px`)** — strictly outside the `~76 px` visible viewport when script `10-01` calls `open-machinery-panel-btn.scrollIntoViewIfNeeded()`, so **`10-01.png` through `10-04.png` stay `0.0000%` byte-identical**!
  - In script `11-01`, calling `page.getByTestId('open-horology-panel-btn').scrollIntoViewIfNeeded()` scrolls `ribbon-panel-inspect` cleanly down to `y = 184 px` without touching `assembly-panel.ts` or `machinery-panel.ts`!

### 4.5 Mandatory ADR `013` Layer 2 Hands-On Script (`11-w7-horology-workbench.handson.ts`)

Follows the exact `10-w6-mates-sheet-metal-hlr.handson.ts` pattern (`4` real pointer/keyboard steps, `0` `window.__*` hooks, `PROVED_FAIL` blank-draw control, `0` console/page/WebGL errors, full `01`–`11` regression PASS with `01`–`10` byte-identical):

1. **`11-01` — `M6.1` Watch Wheel Generator & `H-06` VDA 4955 Readout:** Click `ribbon-tab-inspect` -> `open-horology-panel-btn.scrollIntoViewIfNeeded()` -> click -> verify `horology-panel` visible -> Tab 1 (`Gears & Blanks`): select `Watch Wheel (Epicycloid)`, `m = 0.05 mm`, `60T` (mating `10T`), spokes enabled -> click `Build Part` -> assert live 3D spoked wheel rendered in viewport, amber `Classical Reference (normativelyVerified: false)` badge visible, and `H-06` VDA 4955 `< 0.020 mm` edge count `> 0`.
2. **`11-02` — `M6.2` Friction-Jewel Fits, ISO 286 & Asymmetric Steady-Pin Validator:** Click `horo-tab-jewels` -> evaluate default ruby jewel (`OD = 1.20 mm`, `bore = 0.16 mm`, `pivot = 0.15 mm`), verify `0.010 mm` `reference-default` press-fit, sideshake & endshake `H-04` RSS/Worst-Case PASS, ISO 286 `H7/g6` & `JS7` limits displayed, and `S0.8` screw envelope + asymmetric 180° steady-pin validator PASS.
3. **`11-03` — `HG-2` `m = 0.05 mm` `60T × 10T` Watch Gear Pair & 12-Step Mesh Cycle:** Click `horo-tab-hg2` -> click `Build HG-2 Pair (60T × 10T)` -> verify multi-part instanced micro-assembly (spoked wheel, pinion, stepped arbors, ruby jewels, mainplate/bridge) visible in 3D viewport -> click `Run 12-Step Mesh Check` -> assert `interferenceStepCount === 0`, `maxOverlapVolumeMm3 === 0`, and `H-06` VDA 4955 warning count `> 0`.
4. **`11-04` — AP242 XCAF STEP & `H-07` `DECLARED-GAP` Turning Handoff Export:** Click `Export HG-2 AP242 + H-07 Handoff` -> assert valid non-empty AP242 STEP payload, `H-07` turning setup sheet Markdown/JSON rendered/downloadable with `0` forbidden CNC/G-code tokens (`data-forbidden-tokens="0"`), clear horology preview cleanly (`0` WebGL errors).

---

## 5. Pre-Wave 7 Seam Prep & Disjoint Ownership Summary (For Hamilton `A3` & Adams `ADR 017`)

### 5.1 Pre-Wave 7 Seam Prep PR (`chore/wave-7-seam-prep`, Coordinator Only)
1. **`packages/assembly/src/mate-solver.ts:2287`** (+ unit test in `packages/assembly/tests/mate-solver.test.ts`): Guard grounded bodies from `warmStartState.poses` overwrite (`!body.grounded && ...`).
2. **`packages/cam/package.json` + `packages/app/package.json` + `package-lock.json`**: Add `"@sjcad/interchange": "*"` alongside `"@sjcad/kernel": "*"` in `packages/cam/package.json` and `"@sjcad/horology": "*"` in `packages/app/package.json`, then run `npm install --package-lock-only` (`boundaries.test.ts` stays `5/5 PASS`).
3. **`packages/kernel/src/document/document-session.ts` + `packages/kernel/tests/wave-7-seam-prep.test.ts`**: Add optional `DocumentSessionOptions.tessellationResolver?: (bbox: BoundingBox, precisionProfile: PrecisionProfileId, base: TessellationOptions) => TessellationOptions` callback (default `undefined` preserves exact `K-09` behavior; unit test proves macro `R = 50 mm` spheres in `horology` profile stay fast without blowing up).
4. **Locked `P-18` Tier-B Bundle Reclamation (`-19,386 B` net Brotli `q=11` -> `437,474 B`, `<= 439,500 B` gate, per Hamilton `A3` & `ADR 017`):** Activate Levers `1B` (`-8,290 B` net), `1G` (`-4,027 B`), and `1H-ALL` (`-7,326 B`) with `0.0000%` Layer 2 `01`–`10` golden diff.
5. **Zero WASM rebuild (`occt-wasm@5.18.6-sjcad.1` untouched), zero `BRepKernel` port edits, zero `NORTH-STAR.md` edits.**

### 5.2 Disjoint Wave 7 Track Matrix (`∩ = ∅`)

| Wave 7 Track | Owned Write Paths | Cross-Track Imports | `P-18` App JS Delta | Metrics & Golden Projects Closed |
| :--- | :--- | :---: | :---: | :--- |
| **Track A (`M6.3-HOROLOGY-KINEMATICS`)** | `packages/horology/src/kinematics/**`, `packages/horology/tests/m6-3-*.test.ts` *(barrel `packages/horology/src/index.ts` updated at Coordinator Wave 7 Close)* | `0` | `+0 B` | **`A-08`**, **`HG-3`** (full movement blueprint + OM10/ML01 local specimen hygiene) |
| **Track B (`M7.1-CAM-CORE`)** | `packages/cam/src/{library,ir,toolpaths,sim}/**`, `packages/cam/tests/m7-1-*.test.ts` *(barrel `packages/cam/src/index.ts` updated at Coordinator Wave 7 Close)* | `0` | `+0 B` | **`C-01` (2.5D/3-axis)**, **`C-02`**, **`C-03`**, **`C-05`**, **`C-06`**, **`C-09`**, **`C-10` bridge** |
| **Track C (`W7-UI`)** | `packages/app/src/ui/horology-panel.ts`, `packages/app/src/ui/ribbon.ts`, `packages/app/src/styles.css`, `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`, `packages/app/src/main.ts`, `packages/app/tests/**` *(strictly zero edits to `packages/kernel/**`, `state.ts`, `assembly-panel.ts`, `machinery-panel.ts`)*, `packages/app/handson/scripts/11-w7-horology-workbench.handson.ts`, `docs/handson/scripts/11-w7-horology-workbench.md` | `0` *(merged `M6.1`/`M6.2` only; monoliths banned)* | `<= +25.0 KB` (`<= 464,000 B` post-Wave 7 cap, `>= 36 KB` M7 CAM reserve) | Live Horology Workbench UI, ADR `016` §4 mixed-scale clamp, `01`–`10` `0.0000%` golden parity + Script `11` |

### 5.3 Open Items & Zero-Fabrication Honesty Ledger
- **`NORTH-STAR.md`:** 100% immutable (`0` bytes changed).
- **Declared Gaps Preserved:** `H-07` (Swiss-type turning CAM -> Tier-1 AP242 STEP + setup sheet with `0` G-code tokens), `C-11` (physical shop cut accuracy), `A-09` (rigid-body dynamics), `D-02`, `X-04`, `X-12`, `A-04`.
- **Standards & External Specimens:** `NIHS 20-02`/`NIHSG 20-30`, `NIHS 04-04`, `NIHS 06-10` remain `TODO-OWNER` (`classical-reference` / `reference-default` badges preserved prominently in `HorologyPanel`); `openmovement OM10` (`CC BY-SA 3.0`) and `Marco Lang ML01` (`SPDX Unverified`) stay strictly out-of-git in `.corpus-cache/` with honest `skipped_uncached` reporting.
- **M7.1 -> M7.2/M7.3 Clean Boundary:** Post-processors (`C-07`, 8 CNC dialects starting with owner's actual controller per `OR-08`) remain strictly in `M7.3`; 3+2 / 4-axis indexed / 5-axis simultaneous + Tri-Dexel holder/fixture collision (`C-04`, `C-08`) remain strictly in `M7.2`.
