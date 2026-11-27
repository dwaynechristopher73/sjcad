# ADR 017: Wave 7 Architecture — `M6.3` Movement Kinematics & `HG-3`, `M7.1` Multi-Axis CAM Core Foundation, `W7-UI` Horology Workbench, Tier-B `P-18` Reclamation, and Dual Build-Gate Certification

- **Status:** Accepted (Architecture Baseline for Wave 7 Execution)
- **Date:** 2026-11-27
- **Milestone:** Milestone 6 Close (`M6.3` Movement Kinematics, Escapements & `HG-3` Full Hand-Wound Movement) + Milestone 7 Kickoff (`M7.1` Headless 2.5D/3-Axis CAM Core & Z-Map Stock/Gouge Simulator) + Wave 7 Workbench UI (`W7-UI` for merged `M6.1` + `M6.2` Horology)
- **Depends On:** [ADR 007](./007-horology-and-assemblies.md), [ADR 008](./008-manufacturing-and-cam.md), [ADR 009](./009-live-browser-and-ci-verification.md), [ADR 011](./011-competitive-benchmarks-and-parity-gates.md), [ADR 012](./012-multi-team-wave-architecture.md), [ADR 013](./013-test-strength-gates.md), [ADR 014](./014-custom-occt-wasm-and-wave-4-architecture.md), [ADR 015](./015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md), [ADR 016](./016-m6-horology-and-wave-6-architecture.md)
- **Grounded In:**
  - [R10-m6-3-kinematics-w7-ui-horology-and-m7-1-cam-prep.md](../research/R10-m6-3-kinematics-w7-ui-horology-and-m7-1-cam-prep.md) (empirical `occt-wasm@5.18.6-sjcad.1` & `clipper2-ts@2.0.1-19` Probes 1–2 uncovering the live `mate-solver.ts:2287` grounded-body warm-start bug, 4-stage `4,000:1` going-train `internalStopTol: 1e-13` requirement for `A-08 <= 1e-9`, `2.70e-9 mm` 48-month perpetual calendar lift, `7.11e-15 mm` hybrid `getFaceSurfaceData()` + BVH drop-cutter accuracy, and live `styles.css` vertical ribbon overflow check)
  - [A3-wave-7-bundle-strategy-kinematics-and-cam-readiness.md](../analysis/A3-wave-7-bundle-strategy-kinematics-and-cam-readiness.md) (in-memory Vite `6.4.6` Tier-B `-19,386 B` Brotli `q=11` reclamation proof, `+9,824 B` `horology-assembly-fits.ts` monolith trap measurement, CI 2-core V8 coverage `12`-step BSpline guardrail, `Float32Array` Z-Map & SoA BVH `C-09 <= 10 s` scaling, and `HG-3` / `OR-08` CNC shop readiness)
- **North Star Lock:** `docs/architecture/NORTH-STAR.md` remains **100% immutable and byte-identical**. Zero numeric tolerances, zero `P-18` limits (`500,000 B` App JS / `5,000,000 B` Kernel WASM static Brotli `q=11`), and zero licensed NIHS/ISO/AFNOR tables are altered or committed.

---

## Context

Wave 6 merged 100% green onto `main` (`a59dfdae`, `M6.1` & `M6.2` complete, `MG-2` & `HG-2` closed, `W6-UI` shipped, `617/617` Vitest, `24/24` E2E, `50/50` desktop Layer 2 `01`–`10` PASS, `87/112` scorecard `87/87 PASS`, `P-18 = 456,860 B` App JS across strictly `3` `.js` assets / `4,620,162 B` Kernel WASM). Five verified architectural facts govern Wave 7:

1. **Zero WASM Rebuild & Zero New `BRepKernel` Methods:** Live audit of `packages/kernel/src/port/brep-kernel.ts` confirms existing `BRepKernel` primitives (`createPlanarFaceFromCurveLoops`, `extrudeShape`, `locateShape`, `measureOverlapVolume`, `tessellateWithFaces`, `getFaceSurfaceData`, `getFaceSurfaceNormal`, `projectPointOnFace`, `exportXcafStep`) cover 100% of `M6.3`, `M7.1`, and `W7-UI`. `occt-wasm@5.18.6-sjcad.1` remains locked at `4,620,162 B`.
2. **Live `M5.2` Grounded-Body Warm-Start Bug (`R10` Probe 1):** `packages/assembly/src/mate-solver.ts:2287` executes `options.warmStartState?.poses[body.id] ?? body.initialPose` unconditionally, silently freezing `grounded: true` driven input shafts across kinematic sweeps (`maxRatioRelErr = 0.9583`). Furthermore, on a 4-stage `4,000:1` going train, default `internalStopTol` (`1e-8`) amplifies stage-1 residuals to `9.63e-8` (`> 1e-9` `A-08`), requiring `angularTolRad: 1e-11, internalStopTol: 1e-13` plus a DAG predictor-corrector.
3. **`P-18` Milestone 7 Headroom Wall (`456,860 B / 500,000 B`):** Only `43,140 B` remain. Wiring interactive `M6.1` + `M6.2` `@sjcad/horology` into `cad.worker.ts` (excluding the `+9,824 B` `MG-2`/`HG-2` test-fixture monoliths!) plus `HorologyPanel` costs `~+22.5–24.5 KB`, which without reclamation would leave `< 21 KB` for all of Milestone 7 Multi-Axis CAM UI. Hamilton's Tier-B reclamation (`1B + 1G + 1H-ALL`) reclaims **`-19,386 B`** (`456,860 -> 437,474 B`) in Pre-Wave 7 Seam Prep so Wave 7 closes `<= 464,000 B` with **`>= 36.0 KB` direct reserve** for Milestone 7 CAM UI.
4. **CI 2-Core V8 Coverage (`< 7m30s` Target) & `C-09 <= 10 s` Scaling:** Running `4 × 36` BSpline `Common(fuzzy=0)` gear-train checks takes `20.7 s` desktop (`~72–103 s` CI V8), while calling `distanceBetween` in a kinematic loop takes `177.4 s` desktop (`~798 s` CI kill). Similarly, brute-force `1M`-query drop-cutter over `101K` triangles takes `17.8 s` (`> 10 s` `C-09`), whereas hybrid `getFaceSurfaceData()` analytic contact + upward-culled SoA flat XY BVH + adaptive chord sampling achieves `7.11e-15 mm` (`C-02 <= 1e-3 mm`) in `< 4.0 s` (`C-09 <= 10 s`).
5. **Mandatory Dual Build-Gate Governance (Pillar 3 Brief `H4`):** Following PR #69 governance strengthening, engineering verification is split across two independent certifying authorities so neither quality/regression checks nor physical/numerical precision and 1:1 file-conversion fidelity can regress silently.

---

## Decisions

### 1. Mandatory Pre-Wave 7 Seam Prep PR (`chore/wave-7-seam-prep`)
Before Wave 7 builder worktrees branch, `@coordinator` merges one bounded Seam Prep PR onto `main` establishing all shared fixes, bundle reclamation, and acyclic workspace dependencies (`0` WASM rebuild, `0` `BRepKernel` port changes):

1. **`M5.2` Warm-Start Grounded-Body Guard (`packages/assembly/src/mate-solver.ts:2287` + `packages/assembly/tests/mate-solver.test.ts`):**
   - Guard line `2287` so grounded bodies always honor their newly commanded `body.initialPose`:
     ```ts
     const seededPose =
       !body.grounded && options.warmStartState?.poses[body.id] !== undefined
         ? options.warmStartState.poses[body.id]!
         : body.initialPose;
     ```
   - Add targeted unit regression tests proving a grounded driven input shaft advances across multi-step warm-started `solveAssemblyMatesV2` calls (`gear_ratio` and `cam_follower`) while free bodies still receive warm-start acceleration.
2. **Hamilton's Tier-B `P-18` Structural Bundle Reclamation (`-19,386 B` Net -> `<= 439,500 B` App JS Brotli `q=11`, Strictly `3` `.js` Assets):**
   - **Lever `1B` (`-8,290 B` net):** Add pure-TS `BufferGeometry` preview helper `packages/app/src/viewport/preview-geometry.ts` (~65–90 LOC, automatically covered by `packages/app/tsconfig.json` `src/**/*.ts` and `eslint.config.mjs` with zero config churn — including ear-clipping triangulation for concave/holed sketch profile regions) and replace all 7 preview-only Three.js geometry constructors (`BoxGeometry`, `SphereGeometry`, `ExtrudeGeometry`, `ShapeGeometry`, `LatheGeometry`, `WireframeGeometry`, `ArrowHelper`) plus `THREE.Shape`/`THREE.Path` in `packages/app/src/viewport/viewport.ts` (`lines 301, 305, 1724, 2396, 2418, 2432, 2519, 2590`) and `packages/app/src/viewport/surface-analysis-overlay.ts` (`line 338`). Keep `PlaneGeometry`, `ConeGeometry`, `CylinderGeometry` untouched (`1B+` skipped for low ROI).
   - **Lever `1G` (`-4,027 B`):** Extend `packages/app/three-browser-vite-plugin.ts` (`load(id)`) to also match `/three/build/three.core.js` and strip all **58** browser-unused `.toJSON()`/`.fromJSON()` methods (`0` call sites across `packages/app/src/`), guarded by an exact-count build-time assertion (`stripped === 58`).
   - **Lever `1H-ALL` (`-7,326 B`):** Extend `UNUSED_WEBGL_SUBSYSTEMS` in `packages/app/three-browser-vite-plugin.ts` (`three.module.js`) with build-time exact-match assertions to stub `WebGLTextures` (exact 12-method contract), flat-color-only `WebGLBackground` (`scene.background.isColor` + clear color/alpha), and `WebGLUniformsGroups` (`bind`/`update`/`dispose`) — verified `0` `Texture`, `0` `RenderTarget`, `0` `UniformsGroup`, `0` skybox references across `packages/app/src/`.
3. **Acyclic Workspace Dependency Seams (`packages/cam/package.json`, `packages/app/package.json`, `package-lock.json`):**
   - Add `"@sjcad/interchange": "*"` alongside `"@sjcad/kernel": "*"` in `packages/cam/package.json` (strictly acyclic DAG: `@sjcad/kernel <- @sjcad/interchange <- @sjcad/cam`; gives `M7.1` direct access to `createClipper2PolygonKernel()`, `Export2DDocument`, and `knife-kinematics.ts` with zero duplication; `boundaries.test.ts` stays `5/5 PASS`).
   - Add `"@sjcad/horology": "*"` to `packages/app/package.json` (strictly acyclic; `packages/app/tests/m4-studio-and-heatmap.test.ts` already restricts `@sjcad/horology` runtime imports exclusively to `packages/app/src/worker/cad.worker.ts`).
   - Run `npm install --package-lock-only` so GitHub Actions `npm ci` passes cleanly with zero lockfile drift and zero duplicate package majors.
4. **Optional `DocumentSessionOptions.tessellationResolver` Hook (`packages/kernel/src/document/document-session.ts` + `packages/kernel/tests/wave-7-seam-prep.test.ts`):**
   - Add optional `readonly tessellationResolver?: (bbox: BoundingBox, precisionProfile: PrecisionProfileId, base: TessellationOptions) => TessellationOptions | undefined;` to `DocumentSessionOptions` (invoked strictly per-body during viewport mesh tessellation inside `DocumentSession`).
   - When `undefined` (all existing callers & `K-09` tests), behavior is 100% unchanged; when provided by `cad.worker.ts` in Wave 7 Track C, macro bodies (`bboxDiagMm > 100 mm`, e.g., `R = 50 mm` sphere) in a `horology` `DocumentSession` clamp cleanly without Track C editing `packages/kernel/**`. Add targeted tests in `packages/kernel/tests/wave-7-seam-prep.test.ts` verifying default `K-09` invariance, macro `R = 50 mm` sphere clamping, and `P-13 = 0`.
5. **Mandatory Pre-Wave 7 Seam Prep Exit Gate:**
   - `npm run verify` green (`0` errors/warnings/skipped, `E-01` offline COOP/COEP PASS, `E-05` PASS, `boundaries.test.ts` `5/5`, `P-13 = 0`).
   - `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets** totaling **`<= 439,500 B` App JS Brotli `q=11`** (`>= 60.5 KB` headroom below immutable `500,000 B`), `occt-wasm = 4,620,162 B`, `dist/sw.js < 5,000 B`.
   - Desktop Layer 2 `npm run test:handson` passes **`50/50 PASS` across `01`–`10` at `0.0000%` golden diff** (proving `1B + 1G + 1H-ALL` cause zero visual or WebGL regressions across drafts, overlays, and viewports).
   - Desktop perf sanity PASS (`P-02 <= 800 ms`, `P-07 <= 500 ms`, `P-15 <= 10,000 ms`, `A-03`/`P-10 >= 30 fps`).
   - **Mandatory Dual Sign-Off:** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Pillar 3 Brief `H4` `METROLOGY & CONVERSION CERTIFIED PASS`).

---

### 2. Wave 7 Parallel 3-Track Architecture (`A ∩ B = A ∩ C = B ∩ C = ∅`, Zero Cross-Track Coupling)

#### Track A — `M6.3-MOVEMENT-KINEMATICS` (`packages/horology/src/kinematics/**`, `kernel-only`, `+0 B` App JS)
- **Zero Existing File Edits:** Creates strictly new modules under `packages/horology/src/kinematics/**` and `packages/horology/tests/m6-3-*.test.ts`. Leaves `packages/horology/src/{index,involute-gear,iso-286,tolerance-stack}.ts`, `packages/horology/src/{gears,horology-parts,quality,jewels}/**`, `packages/assembly/**`, and `packages/cam/**` 100% untouched.
- **Driven `N`-Stage Gear-Train Kinematics (`kinematics/gear-train-kinematics.ts`, `A-08 <= 1e-9`):**
  - Wraps `@sjcad/assembly` `solveAssemblyMatesV2` (`revolute` + `gear_ratio`) with mandatory **`angularTolRad: 1e-11, linearTolMm: 1e-9, internalStopTol: 1e-13`**, analytic DAG predictor seeding (`theta_k = phase_k + prod(ratio_i) * theta_0`), and defensive free-body-only `warmStartState` filtering. Computes exact end-to-end signed ratio, ideal/net horological torque transmission, and beat rate (`VPH = 2 * Z_e * |R_{c->e}|`).
  - Reuses `verifyWatchGearPairMeshCycle` (`locateShape` + direct `measureOverlapVolume` / `Common(fuzzy=0)` — **never** `getMinimumDistance()` / `distanceBetween` in kinematic loops!).
- **Escapement Geometry & Impulse Kinematics (`kinematics/escapements.ts`):**
  - Implements all 3 `EscapementKind` architectures: **Swiss lever** (15T club-tooth escape wheel + entry/exit pallet stones + roller/impulse jewel + banking-pin angular `limits` & draw/lock/drop/lift checks), **co-axial** (dual-level 8T escape wheel + 3-stone lever + radial/tangential dual-channel impulse), and **chronometer detent** (15T straight-impulse wheel + locking stone + passing spring deflection + impulse/discharging rollers), with valid 3D B-Rep builders via `createPlanarFaceFromCurveLoops` + `extrudeShape` (`maxTol <= 1e-4 mm`, `P-13 = 0`).
- **48-Month Perpetual Calendar Cam & Lever Lift (`kinematics/perpetual-calendar.ts`, `A-08 <= 1e-6 mm`):**
  - Maps the 4-year Gregorian cycle (`48` sectors of `7.5°`: Year 0 leap Feb=29, Years 1–3 common Feb=28) onto `@sjcad/assembly` `CamProfileSpec` (`96` dwell + `C2` cycloidal ramp segments), verifies `solveAssemblyMatesV2` `cam_follower` lift to `<= 1e-6 mm`, evaluates month-end date-star extra tooth jumps & jumper clearance, and builds the 3D B-Rep 48-month cam solid (`P-13 = 0`).
- **Clean-Room `HG-3` Hand-Wound Movement Blueprint (`kinematics/hg3-movement.ts`) & Out-of-Git Specimen Hygiene (`kinematics/external-movement-specimens.ts`):**
  - Original SJ Cad parametric movement using ETA 6497-1 (`36.60 × 4.50 mm`, 17 jewels, `18,000 A/h`, `46.7 h` reserve) **strictly as an envelope/part-count yardstick** (never copying proprietary ETA drawings): `Ø36.60 mm` mainplate + 3 bridges, 4-stage going train (`80/12 × 64/8 × 75/10 × 80/8` -> `600:1` center-to-escape exact), 15T Swiss lever escapement, 17 jewels (`H-04 <= 1e-9` stacks), `S0.8`–`S1.2` screws (`sourceTag: 'reference-default'`) + asymmetric steady pins, `@sjcad/assembly` `0` clashes, `H-06` VDA 4955 report, AP242 XCAF STEP, and `H-07` `DECLARED-GAP` horology setup sheet (`0` G-code tokens).
  - **CI 2-Core V8 Budget Rule (`A3` §3.2):** Full `36–360`-step analytic/`SE(3)` sweeps and `36`-step escapement sweeps run in unit/coverage; cap BSpline multi-wheel B-Rep `Common(fuzzy=0)` sweeps in CI unit tests to **`12` steps/stage** split across focused `it(...)` blocks (`{ timeout: 45_000 }`) with shared `beforeAll`/`afterAll` teardown asserting `P-13 = 0`.
  - Out-of-git **`openmovement-om10`** (`CC-BY-SA-3.0`, preserving mandatory *ébauche* marking notice) and **`marco-lang-ml01`** (`SPDX Unverified`) local verification helper strictly honoring `.corpus-cache/` Zero-Fabrication `skipped_uncached` (zero third-party STEP files in Git).

#### Track B — `M7.1-CAM-CORE` (`packages/cam/src/{library,ir,toolpaths,sim}/**`, `kernel-only`, `+0 B` App JS)
- **Zero Shared File Edits:** Creates strictly new files under `packages/cam/src/{library,ir,toolpaths,sim}/**` and `packages/cam/tests/m7-1-*.test.ts`. Leaves `packages/cam/src/index.ts` (Coordinator wires barrel exports in `chore/wave-7-close`), `packages/cam/package.json`, `packages/horology/**`, `packages/interchange/**`, and `packages/app/**` untouched.
- **Tool Library, Stock, WCS & Controller-Agnostic `CamProgram` IR (`library/tool-library.ts`, `ir/cam-ir.ts`):**
  - Headless tool definitions (`flat-endmill`, `ball-endmill`, `bull-nose`, `chamfer`, `drill`, `tap`, `boring-bar`, `thread-mill`, `laser`, `drag-knife`, `tangential-knife` + shank/stickout/holder profile for `M7.2` `C-08`), starter CNC machine-envelope (`406 × 279 × 254 mm` Haas/Tormach intersection) & Al 6061 / Brass C36000 / 304–316L Stainless feeds/speeds presets explicitly tagged **`sourceTag: 'reference-default'`** (`A3` §4.2), Stock (`box`/`cylinder`/`solid`), WCS (`G54`–`G59`), and discriminated `ToolpathMove` union (`comment`, `wcs`, `tool-change`, `spindle`, `coolant`, `rapid`, `linear`, `arc-cw`, `arc-ccw`, `drill-cycle`).
  - **Strict `OR-08` Non-Lock-In Boundary:** **`0` G-code text strings and `0` post-processor code in `M7.1`**; post-processors stay strictly in `M7.3`.
- **2.5D Milling & Knife Bridge (`toolpaths/milling-25d.ts`, `toolpaths/knife-cam-adapter.ts`):**
  - Profile/contour/face/slot/chamfer/engrave preserving **`C-03 === 100%` analytic `arc-cw`/`arc-ccw` moves** on analytic circular geometry (zero faceting on circles/arcs) with tangent lead-in/out and helical ramp entry.
  - Multi-island concentric offset pocketing via `@sjcad/interchange` `createClipper2PolygonKernel()` (`1e6` centroid-shifted scale).
  - Engagement-bounded adaptive/trochoidal clearing guaranteeing measured max engagement angle **`C-06 <= targetEngagementDeg + 2.0°`** (critical for 304/316L stainless work-hardening prevention).
  - Drilling/peck/chip-break/rigid-tap/bore (`drill-cycle`) and true helical `arc-cw`/`arc-ccw` thread milling (`G-10`).
  - Thin `C-10` bridge wrapping `@sjcad/interchange`'s verified `compensateContourForKnife()` (plus `compensateDragKnifeContour`, `compensateTangentialKnifeContour`, `simulateDragKnifeTip` in `knife-kinematics.ts`, `0.015 mm <= 0.05 mm`) into `CamProgram` IR with zero math duplication.
- **Hybrid 3-Axis Surface Drop-Cutter (`toolpaths/drop-cutter-3axis.ts` — `C-01` 3-axis, `C-02 <= 1e-3 mm`, `C-09 <= 10 s`, `G-10`):**
  - Supports Flat, Ball, and Bull-Nose/Toroidal cutters across **`3d-parallel`**, **`3d-waterline`**, **`3d-scallop`**, **`3d-pencil` (`G-10`)**, and **`3d-rest` (`G-10`, consuming Z-Map stock)**.
  - **Hybrid Two-Path Engine (`R10` Probe 2 & `A3` §3.3):** Evaluates `plane`/`cylinder`/`cone`/`sphere`/`torus` faces analytically via one-time `kernel.getFaceSurfaceData()` extraction (`<= 1e-12 mm` error, zero WASM calls in inner raster loop), and evaluates `bspline`/freeform/trimmed faces via upward-normal-culled (`nz > -1e-6`) flat TypedArray SoA XY BVH (precomputed triangle planes) + adaptive along-pass chord bisection + `projectPointOnFace()` refinement when `toleranceMm <= 1e-3 mm`. Closes both **`C-02 <= 1e-3 mm`** and **`C-09 <= 10,000 ms`** (`desktop`).
- **Volumetric `Float32Array` Z-Map Stock & Gouge Simulator (`sim/zmap-simulator.ts` — `C-05`, `P-12`, `P-17 = 0`):**
  - Memory-bounded deterministic `Float32Array` heightfield with automatic default pitch clamping to **`<= 16M` cells (`64 MiB`)** and hard explicit opt-in ceiling **`<= 25M` cells (`100 MiB`)**.
  - Sweeps every `linear` and `arc-cw`/`arc-ccw` cut at `<= 0.5 * min(dx, dy)` step, verifying **`C-05`: `0` gouges beyond tolerance across 10 distinct test parts** + `100%` catch rate on seeded `>= 0.02 mm` gouges, and emitting `ZMapStockSnapshot` for `3d-rest` machining (`P-13 = 0`).

#### Track C — `W7-UI-HOROLOGY` (`packages/app/**` & `docs/handson/**`, Sole `UI-touching` Track)
- **Zero Cross-Track Coupling & Monolith Ban:** Consumes **exclusively already-merged `main` `M6.1` + `M6.2` `@sjcad/horology` APIs** strictly inside `packages/app/src/worker/cad.worker.ts` (enforced by the 6-package Single-Side Worker Guard in `m4-studio-and-heatmap.test.ts`). **Explicitly BANS importing `buildMg2GearReducerAssembly` and `buildHg2JewelArborSubassembly` into `cad.worker.ts`** (`A3` §2.2: prevents `+9,824 B` monolith bloat from `cax-if-postprocessor`/`step-roundtrip`/`fasteners`!). Instead, `cad.worker.ts` composes `HG-2` pair & `H-07` handoff directly from lean `M6.1` + `M6.2` + already-imported `@sjcad/interchange` primitives.
- **Hidden-by-Default 3-Tab `HorologyPanel` (`packages/app/src/ui/horology-panel.ts`, Reusing `panel-helpers.ts`):**
  1. `Gears & Blanks (M6.1)` (`horo-tab-gears`): Watch wheel/pinion (`epicycloid`/`ogival`), involute spur/helical/internal, barrel, arbor, mainplate blank; prominent amber **`Classical Reference — normativelyVerified: false (OWNER-INPUTS §4)`** badge; live 3D Transferable mesh; **`H-06` VDA 4955 `< 0.020 mm` edge/face warning readout**; AP242 STEP export.
  2. `Jewels & Fits (M6.2)` (`horo-tab-jewels`): Friction-jewel press-fit (`0.010 mm` `reference-default` badge), radial sideshake & axial endshake `H-04` Worst-Case/RSS/`Cp`/`Cpk`, ISO 286 (`H7/g6`, `H7/f7`, `H7/p6` + `JS7`/`K7`/`M7` bearing housings), `S0.3`–`S2.0` / `M0.6`–`M2.0` micro-fasteners (`reference-default` badge), and 180° asymmetric steady-pin validator + 3D preview.
  3. `HG-2 Pair & H-07 Handoff` (`horo-tab-hg2`): One-click `m = 0.05 mm` `60T × 10T` spoked wheel + pinion + stepped arbors + ruby jewels + mainplate/bridge instanced micro-assembly, 12-step direct `Common(fuzzy=0)` mesh-cycle check (`0` overlap mm³), `H-06` VDA 4955 count (`> 0`), and AP242 XCAF STEP + `H-07` `DECLARED-GAP` horology turning setup sheet (`data-forbidden-tokens="0"`, `0` G-code tokens).
- **ADR `016` §4 Mixed-Scale `horology` Viewport Deflection Clamp:** Implements pure, unit-tested `resolveHorologyViewportLinearDeflection(bbox, precisionProfile, baseLinearDeflectionMm)` (`Math.max(5e-4, bboxDiagMm * 1e-4)` strictly when `precisionProfile === 'horology'` and `bboxDiagMm > 100 mm`) and wires it in `cad.worker.ts` both into Seam Prep's `DocumentSessionOptions.tessellationResolver` callback (protecting `DocumentSession` bodies with `0` edits to `packages/kernel/**`) and onto direct worker-built horology previews (`BUILD_HOROLOGY_PART`, `BUILD_HG2_PAIR`) — preserving exact `5e-4 mm` for all `<= 100 mm` watch parts and leaving B-Rep geometry, `K-09`, and `X-10` exports untouched.
- **Strict `01`–`10` Golden Byte-Identity (`0.0000%` Drift):**
  - Leave `packages/app/src/ui/assembly-panel.ts`, `packages/app/src/ui/machinery-panel.ts`, and `docs/handson/goldens/01-*`..`10-*` **100% untouched**.
  - Place `open-horology-panel-btn` in **`.ribbon-group-horology-overflow { position: absolute; left: 1120px; top: 184px; height: 60px; border-right: none; padding-right: 0; }`** inside `ribbon-panel-inspect` (`28 px` below `machinery-overflow` at `top: 96..156 px` and without widening `scrollWidth` past `assembly-overflow` at `left: 1320px`).
  - Ship 4-step ADR `013` Layer 2 script `11-w7-horology-workbench.handson.ts` (`4/4 PROVED_FAIL`, primary-model full-size PNG inspection, **`54/54 PASS`** across `01`–`11` with `01`–`10` byte-identical).

---

### 3. Reconciled Wave 7 & Milestone 7 `P-18` Brotli `q=11` Budget Table (`A3` §2.4)

`DEFAULT_JS_LIMIT_BYTES = 500_000` and `DEFAULT_WASM_LIMIT_BYTES = 5_000_000` in `scripts/check-bundle-size.mjs` remain **100% immutable**. Strictly **`3` `.js` assets** and `dist/sw.js < 5,000 B` are enforced across all waves.

| Phase / Track | Target Chunk(s) & Scope | Exact Budget Delta (Br11) | Cumulative App JS | Remaining Reserve vs `500,000 B` | Hard Enforcement Gate |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Baseline `main` (`a59dfdae`)** | `index` `209,921 B` + `cad.worker` `223,989 B` + `occt-wasm` `22,950 B` | — | `456,860 B` | `43,140 B` | Measured (`check:bundle`) |
| **Pre-Wave 7 Seam Prep (`chore/wave-7-seam-prep`)** | Tier-B Reclamation (`1B` `preview-geometry.ts` `-8,290 B` + `1G` `three.core.js` `toJSON/fromJSON` `-4,027 B` + `1H-ALL` `WebGLTextures`/`WebGLBackground`/`WebGLUniformsGroups` `-7,326 B`) + `mate-solver.ts:2287` guard + `DocumentSessionOptions.tessellationResolver` hook + `@sjcad/interchange` -> `@sjcad/cam` & `@sjcad/horology` -> `@sjcad/app` + `package-lock.json` sync | **`-18,800 to -19,386 B`** | **`~437,474–438,100 B`** | **`~61,900–62,526 B`** | **Hard Gate: `<= 439,500 B` (`3` `.js` assets, `50/50` `01`–`10` `0.0000%` diff)** |
| **Wave 7 Track A (`M6.3-MOVEMENT-KINEMATICS`)** | `@sjcad/horology` (`src/kinematics/**`, `tests/m6-3-*` — 100% headless) | **`+0 B`** | `<= 439,500 B` | `>= 60,500 B` | **Hard Gate: `+0 B` (`<= 439,500 B`)** |
| **Wave 7 Track B (`M7.1-CAM-CORE`)** | `@sjcad/cam` (`src/{library,ir,toolpaths,sim}/**`, `tests/m7-1-*` — 100% headless) | **`+0 B`** | `<= 439,500 B` | `>= 60,500 B` | **Hard Gate: `+0 B` (`<= 439,500 B`)** |
| **Wave 7 Track C (`W7-UI-HOROLOGY`)** | `cad.worker` (interactive `M6.1`+`M6.2` `+15.5 KB` — **monoliths BANNED!** + RPCs & mixed-scale clamp `+3.5 KB`) + `index` (3-tab `HorologyPanel` reusing `panel-helpers.ts` + ribbon overflow `+3.8 KB`) | **`+22,500 to +24,500 B`** *(cap `<= +25,000 B`)* | **`~460,000–462,600 B`** | **`~37,400–40,000 B`** | **Hard Post-Wave 7 Gate: `<= 464,000 B` (`>= 36.0 KB` direct M7 reserve; `54/54` `01`–`11` PASS)** |
| **Milestone 7 (`M7.1`–`M7.3` CAM Workbench UI, Waves 8–9)** | `cad.worker` (`@sjcad/cam` + RPCs `~+25–29 KB`) + `index` (`CamPanel` + toolpath/Z-Map overlay `~+6–7 KB`), with Lever `1H-d` (`~-3.5 to -5.5 KB`) held as locked emergency reserve | `+31,000 to +36,000 B` | `~491,000–498,600 B` | **`>= 1,400–9,000 B`** | **Immutable `P-18` Gate: `<= 500,000 B`** |

*(Kernel WASM remains `4,620,162 B <= 5,000,000 B` throughout Wave 7.)*

---

### 4. Mandatory Dual Build-Gate Sign-Off Governance (PR #69 Pillar 3 Rule)

Starting with Pre-Wave 7 Seam Prep and every Wave 7 track PR (`feat/wave-7-track-{a,b,c}`) and Wave 7 Close (`chore/wave-7-close`), **NO PR may merge onto `main` until BOTH independent certifying authorities issue an explicit PASS verdict**:

1. **John Jay (`@jay` / `jay-verifier`) — `CERTIFIED PASS`:**
   - Enforces ADR `009`/`011`/`012`/`013`/`017` 3-layer QA: exact Disjoint File Ownership (`git diff --name-only`), `npm run verify` (`0` errors/warnings/skipped, `boundaries.test.ts` `5/5`, 6-package Single-Side Worker Guard `0` violations, `E-01`/`E-05`, `P-13 = 0`, `P-17 = 0`), `P-18` hard cap (`<= 439,500 B` Seam Prep, `+0 B` Tracks A/B, `<= 464,000 B` Track C across strictly `3` `.js` assets), desktop Layer 2 (`50/50` `01`–`10` `0.0000%` on Seam Prep; `54/54` `01`–`11` with `4/4 PROVED_FAIL` and `01`–`10` byte-identical on Track C), and Layer 3 GitHub Actions CI green with `coverage < 7m30s` (`< 10m` hard cap).
2. **Alexander Hamilton (`@hamilton` / `hamilton-analyst`) — Pillar 3 Brief `H4` `METROLOGY & CONVERSION CERTIFIED PASS`:**
   - Independently certifies numerical/geometric metrology down to the active profile floor and 1:1 file-conversion fidelity across every track:
     - **Seam Prep:** `mate-solver.ts:2287` warm-start accuracy (`0` frozen grounded shafts) and `1B + 1G + 1H-ALL` visual/geometric equivalence (`0.0000%` golden diff, `0` preview tessellation drift).
     - **Track A (`M6.3`):** Sub-unit horology accuracy (`1e-6 mm` perpetual calendar lift, `A-08 <= 1e-9` 4-stage going-train ratio, `maxTol <= 1e-4 mm` escapements & `HG-3`, `H-04 <= 1e-9` 17-jewel stacks, `0` clean B-Rep overlap, valid 1:1 AP242 XCAF STEP + `H-06` VDA 4955 + `H-07` `0`-G-code handoff, clean-room IP & `.corpus-cache/` hygiene).
     - **Track B (`M7.1`):** Sub-unit CAM metrology (`C-02 <= 1e-3 mm` on analytic & freeform surfaces, `C-03 === 100%` true analytic `G2`/`G3` arcs, `C-05` `0` gouges across 10 parts & seeded-gouge catch, `C-06 <= target + 2°` engagement bound, `C-09 <= 10 s` desktop, `C-10 <= 0.05 mm` knife bridge, `0` premature G-code strings, `<= 64 MiB` auto / `<= 100 MiB` hard Z-Map RAM).
     - **Track C (`W7-UI`):** UI-to-Worker-to-Kernel-to-Export 1:1 parity (exact `horology` `5e-4 mm` watch precision vs `> 100 mm` clamp, `classical-reference` & `reference-default` badges preserved, `H-06` counts & `H-04`/`H-05` values match headless kernel 1:1, AP242 STEP & `H-07` setup sheet conversion fidelity with `0` G-code tokens, and `<= 464,000 B` monolith-free bundle).

---

### 5. Preserved Declared Gaps & Zero-Fabrication Honesty Ledger
- **Declared Gaps Preserved Unchanged:** `H-07` (Swiss-type turning CAM -> Tier-1 AP242 STEP + setup sheet with `0` G-code tokens), `C-11` (physical shop cut accuracy), `A-09` (rigid-body dynamics), `D-02`, `X-04`, `X-12`, `A-04`.
- **`TODO-OWNER` & License Discipline:** `NIHS 20-02`/`NIHSG 20-30`, `NIHS 04-04`, `NIHS 06-10`, and `OR-08` CNC mill model remain `TODO-OWNER` (all reference values tagged `classical-reference`/`normativelyVerified: false` or `sourceTag: 'reference-default'`). `openmovement-om10` (`CC-BY-SA-3.0`) and `marco-lang-ml01` (`SPDX Unverified`) stay strictly out-of-git in `.corpus-cache/` with honest `skipped_uncached` reporting. `M7.2` (3+2 / 4-axis / 5-axis simultaneous + Tri-Dexel collision `C-04`/`C-08`) and `M7.3` (8 post-processors `C-07` ordered per `OR-08`) remain cleanly deferred to Waves 8–9.

---

## Consequences

- **Positive:** Closes Milestone 6 at 100% (`A-08`, `HG-3`, live `W7-UI` Horology Workbench), launches Milestone 7 (`M7.1` headless CAM Core closing `C-01` [2.5D/3-axis], `C-02`, `C-03`, `C-05`, `C-06`, `C-09`, `C-10` bridge) in one zero-conflict 3-track parallel wave, fixes the live `M5.2` warm-start bug, preserves **`>= 36.0 KB` direct App JS reserve** for Milestone 7 CAM UI with zero WASM rebuild, and institutionalizes independent `@jay` + `@hamilton` dual sign-off.
- **Risks & Mitigations:**
  - *Lever `1B` pure-TS preview geometry visual drift:* Mitigated by ear-clipping concave/holed sketch fills and mandatory Seam Prep Layer 2 `50/50 PASS` at `0.0000%` golden diff before Wave 7 branches.
  - *`horology-assembly-fits.ts` `+9,824 B` monolith import trap in `W7-UI`:* Mitigated by explicit ban in Track C + `<= 464,000 B` hard `P-18` gate enforced by `@jay` and `@hamilton`.
  - *CI 2-core V8 coverage timeout (`> 7m30s`) on `HG-3` multi-wheel sweeps:* Mitigated by `12`-step/stage BSpline unit cap split across `45_000 ms` `it(...)` blocks and strict ban on `distanceBetween` in kinematic loops.
  - *Track C context ceiling (`55–63%` target, `70%` hard cap):* Mitigated by an explicit `W7-UI-a`/`W7-UI-b` checkpoint valve in Track C's brief.
