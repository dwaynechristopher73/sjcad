# Wave 34 Phase 34A — Track B (`W34-HEADLESS-CAM-HOLEMAKING`, `feat/wave-34-track-b`) — Headless Option C `@sjcad/cam` Helical Thread-Milling Kinematics, Centerline Feed Compensation, Constant-Chip-Area Multi-Pass, Shank Deflection & 3-Wire Inspection (`EQ-CAM-016`) & Deep-Hole Peck-Drilling / Rigid-Tapping Overtravel Mechanics (`EQ-CAM-017`, `24/24` Canonical IEEE-754 Cases + Hamilton Reconciliations `#1`–`#2`, Explicit `vitest.stryker.config.ts:11-26` `14 -> 16`, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 34A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 046](../../../decisions/046-wave-34-v1-23-architecture.md) §3 · [R37](../../../research/R37-wave-34-v1-23-scope.md) §3.2–§3.4, §4.1–§4.2, §5 · [A30](../../../analysis/A30-wave-34-p18-headroom-and-v1-23-metrology.md) §5 & Brief `H30-T3` / `H30-T5` · [WAVE-34-MANIFEST.md](./WAVE-34-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`machining`** (`1e-3 mm` B-Rep / `1e-5 mm` solver; canonical IEEE-754 `mm` Z-up, `µm`, `°`, `rev/min`, `mm/rev`, `mm/min`, `N`, `N·m`, `kW`, `MPa = N/mm²`, `cm³/min`, `s`; `100%` pure TypeScript, `0` OCCT WASM imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18`, Zero-`TS2308` & Explicit `vitest.stryker.config.ts:11-26` Config Catch:**
  - `packages/cam/src/index.ts` and `packages/cam/stryker.config.json` are owned exclusively by Track C -> Track B exports ONLY from `packages/cam/src/holemaking/index.ts` -> **strictly `+0 B` App JS** in Track B!
  - **CRITICAL LIVE CONFIG CATCH:** **`packages/cam/vitest.stryker.config.ts:11-26`** uses an **explicit `14`-file `include` array** (NOT auto-glob!). Track B MUST append `'tests/holemaking/thread-milling-kinematics.test.ts'` and `'tests/holemaking/deep-hole-and-rigid-tap.test.ts'` (`14 -> 16`) so local and CI StrykerJS discover and execute both pure-TS suites!
  - **Zero-Duplication & Zero-`TS2308` Guard:** Import `HIGHSPEED_MACHINE_DYNAMICS_PRESETS`, `HIGHSPEED_MATERIAL_KIENZLE_PRESETS`, `ENDMILL_SUBSTRATE_PROPERTIES`, `HighSpeedMachineId` directly from `'../highspeed/'`, `CamMaterialPresetId`/`CamSourceTag` from `'../library/tool-library.js'`, and `Export2DDocument` / `computeDocumentBounds` / `ensurePolygonWinding` / `polygonToContour2D` / `exportToSvg` / `exportToDxf` / `auditDxf` / `findForbiddenCncCodeTokens` (`packages/interchange/src/3d/setup-sheet.ts:249`) directly from `'@sjcad/interchange'` (**do NOT re-export!**) -> empirically proven **`0` `TS2308` collisions** across all `53` new symbols (`24` + `29`) vs all `366` root-barreled (`419` total) and `376` all-src (`429` total) `@sjcad/cam` exports!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/var/tmp/sjcad-w34-track-b` on `feat/wave-34-track-b` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 7 files ONLY):**
  1. `packages/cam/src/holemaking/thread-milling-kinematics.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-CAM-016`, `24` exports)*
  2. `packages/cam/src/holemaking/deep-hole-and-rigid-tap.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-CAM-017`, `29` exports)*
  3. `packages/cam/src/holemaking/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  4. `packages/cam/vitest.stryker.config.ts` *(`L11-26`: append `'tests/holemaking/thread-milling-kinematics.test.ts'` and `'tests/holemaking/deep-hole-and-rigid-tap.test.ts'` `14 -> 16`!)*
  5. `packages/cam/tests/holemaking/thread-milling-kinematics.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `packages/cam/tests/holemaking/deep-hole-and-rigid-tap.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  7. `docs/handoffs/sessions/2026-12-18-wave-34-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/cam/src/index.ts` *(Track C ONLY!)*, `packages/cam/stryker.config.json` *(Track C ONLY!)*, all existing files under `packages/cam/src/`, `packages/horology/**` *(Track A owns `packages/horology/stryker.config.json`!)*, `packages/leather/**`, `packages/assembly/**`, `packages/kernel/**` *(Track A owns `w11-group-q-tools.test.ts` in Phase 34A!)*, `scripts/**`, `.github/workflows/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Based on the context above, deliver the complete pure-TS headless Option C `@sjcad/cam` holemaking, helical thread-milling & rigid-tapping mechanics engine (`holemaking/thread-milling-kinematics.ts` `EQ-CAM-016` + `holemaking/deep-hole-and-rigid-tap.ts` `EQ-CAM-017`) matching all `24/24` dual-runtime verified canonical IEEE-754 cases (`BaseC1`, `BaseC1-ext`, `Trap C7a/b/c`, `Trap C8a/b`, `Trap C9a/b/c`, `BaseC2`, `BaseC2-deep`, `Trap C10a/b/c`, `BaseC3`, `BaseC3-form`, `Trap C11a/b/c`, `Trap C12a/b/c`, `BaseC3-cal`) to `<= 1e-6`, satisfying ALL code-level binding Hamilton Reconciliations (`#1`–`#2` from `A30` §5.3), 1:1 `machining` SVG/AC1015 DXF schematics (`18.500000 × 10.324760 mm` w/ `BaseC1-ext` non-overlap & `25.000000 × 27.000000 mm` `<= 1e-4 mm`, `auditDxf` `0` errors), Haas/PathPilot `G02`/`G03` climb helical arcs, Bridgeport `findForbiddenCncCodeTokens === 0`, `>= 92%` V8 line coverage, **`>= 80%` local Stryker mutation kill rate** with `0` `RuntimeError`s on BOTH modules, `K-08 3×` byte-identical LF-only zero-timestamp Markdown/JSON/SVG/DXF/NC determinism, `P-13 = 0`, and strictly `+0 B` App JS.

## Technical Specification

Follow the exact exported types, constants, functions, validation guards, 2D schematic schemas, and governing physics in `R37` §3.2–§3.4 & §4.1–§4.2, strictly enforcing Binding Hamilton Reconciliations `#1`–`#2` (`A30` §5.3):

1. **Module 1 — `packages/cam/src/holemaking/thread-milling-kinematics.ts` (`<= 520 LOC`, `EQ-CAM-016`, `24` Exports):**
   - Export all `24` zero-`TS2308` symbols from `R37` §3.2 (`HolemakingErrorCode`, `HolemakingCamError extends RangeError`, `ThreadSideKind`, `ThreadHandednessKind`, `ThreadMillCutterStyle`, `ThreadStandardPresetId`, `ThreadMillClearanceStatus`, `ThreadMillFeedStatus`, `ThreadMillDeflectionStatus`, `ThreadStandardSpec`, `THREAD_MILL_STANDARD_CATALOG`, `ThreadMillPassAllocation`, `ThreeWireInspectionResult`, `ThreadMillKinematicsInput`, `ThreadMillKinematicsResult`, `computeBasicThreadProfile()`, `computeConstantAreaThreadMillPasses()`, `computeThreeWireMeasurement()`, `evaluateThreadMillKinematics()`, `buildThreadMillSchematic2D()`, `buildThreadMillOverlaySegments()`, `emitThreadMillNcOrDroSnippet()`, `renderThreadMillMarkdown()`, `serializeThreadMillJson()`).
   - **Binding Hamilton Reconciliations `#1` & `#2` (Mandatory):**
     - `THREAD_MILL_STANDARD_CATALOG['UNF-3/8-24']` MUST store exact IEEE-754 **`pitchMm: 25.4 / 24`** (`1.0583333333333333 mm`, zero `3.150e-7` truncation drift!).
     - Throw `HolemakingCamError('INVALID_THREAD_MILL_PARAMS', ...)` whenever **`side === 'internal' && overallStickoutMm < threadLengthMm`** (plus all singularity guards in `R37` §3.4).
     - Lock pass-$k$ centerline orbit radius $R_{\text{path},k} = D_{\text{bore}}/2 + d_k - D_c/2$ (internal) and $R_{\text{path},k} = D_m/2 - d_k + D_c/2$ (external), landing on exact $D_{\text{path}}/2$ at $k = N_p$.
     - `emitThreadMillNcOrDroSnippet` (`M03`, starting at `(X = +R_path, Y = 0)` with incremental center **`I = -R_path, J = 0.000`**): internal RH = **`G03 Z+P`**, internal LH = **`G02 Z-P`**, external RH = **`G02 Z-P`**, external LH = **`G03 Z+P`**, wrapped in safe modal headers (`G90 G94 G17 G21` [or `G20`] `G40 G49 G80`). On `bridgeport-series-1` (`.md`), emit strictly plain-English DRO setup/3-wire sheets with **`findForbiddenCncCodeTokens(code).length === 0`** (`packages/interchange/src/3d/setup-sheet.ts:249`).
     - `buildThreadMillSchematic2D`: lock **`R_leftOuter = side === 'internal' ? D_m / 2 : R_path + D_c / 2`** so internal `BaseC1` preserves exact **`18.500000 × 10.324760 mm`** bounds while external `BaseC1-ext` (`R_leftOuter = 12.079848 mm`) has zero contour overlap with the right-side V-thread view (`x >= R_leftOuter + 4.0`).
     - Structure `THREAD_MILL_STANDARD_CATALOG` as a clean zero-init-deref `Object.freeze(...)` lookup table (`sourceTag: 'reference-default'`, flipping strictly to `'owner-calibrated'` on `kc11OverrideMpa`/`elasticModulusOverrideMpa`; forward-ready for Wave 35 `W35-R1a`).
   - **Verified `<= 1e-6` Fixtures (`R37` §5.1, `A30` §5.2):**
     - **`BaseC1`:** `H=1.299038106`, `d2=9.025721421`, `d1=8.376202368`, `hRad=0.8118988160`, `dPath=4.0`, `entryClr=2.376202368`, `beta=6.806972581°`, `kFeed=0.4`, `Fc=162.0`, `Fp=405.0`, `fzEdge=0.03`, `passArea=0.1902887850`, `dd1=0.5740991585`, `dd2=0.2377996576`, `fLat=34.15296213`, `deflTip=26.53786933 µm`, `d2Err=13.26893466 µm`, `wBest=0.8660254038`, `Mow=10.32475953`, `passed: true` (`18.500000 × 10.324760 mm`).
     - **`BaseC1-ext`:** `d3=8.159696017`, `hRad=0.9201519915`, `dPath=16.15969602`, `entryClr=null`, `beta=1.692405778°`, `kFeed=1.980428681`, `Fc=802.0736156`, `Fp=405.0`, `fzEdge=0.03`, `d2Err=3.888696460 µm`, `passed: true` (zero schematic overlap).
     - **`Trap C7a`:** `entryClr=-0.1237976321 <= 0.20`, `clr='cutter-entry-collision-fail'`, `passed: false`.
     - **`Trap C7b`:** `beta=14.85605128° > 12°`, `clr='steep-helix-ramp-warn'`, `passed: true`.
     - **`Trap C7c`:** `beta=20.90545006° > 20°`, `clr='steep-helix-ramp-fail'`, `passed: false`.
     - **`Trap C8a`:** `FpActual=1350.0`, `fzEdge=0.1000000000 > 0.045`, `feed='edge-chip-overload-fail'`, `passed: false`.
     - **`Trap C8b`:** `FpActual=53.91959872`, `fzEdge=0.008986599786 < 0.015`, `feed='edge-rubbing-warn'`, `passed: true`.
     - **`Trap C9a`:** `deflTip=652.7442902 µm`, `d2Err=1305.488580 µm > 150 µm`, `defl='thread-deflection-fail'`, `passed: false`.
     - **`Trap C9b`:** `passArea=0.1268591900`, `deflRes=72.33329213 µm`, `d2Err=144.6665843 µm <= 150 µm`, `defl='marginal-pitch-tol-warn'`, `passed: true`.
     - **`Trap C9c`:** `wMin=0.7575`, `wMax=1.515`, `wireInRange=false`, `Mow=9.526683315`, `defl='wire-size-out-of-range-fail'`, `passed: false`.

2. **Module 2 — `packages/cam/src/holemaking/deep-hole-and-rigid-tap.ts` (`<= 520 LOC`, `EQ-CAM-017`, `29` Exports):**
   - Export all `29` zero-`TS2308` symbols from `R37` §3.2 (`HolemakingToolMaterialId`, `PeckCycleTier`, `DrillMechanicsStatus`, `TapStyleKind`, `TapChamferKind`, `RigidTapStatus`, `HolemakingWorkbenchMode`, `HolemakingToolMaterialSpec`, `HolemakingMaterialFactorsSpec`, `HOLEMAKING_TOOL_MATERIAL_CATALOG`, `HOLEMAKING_MATERIAL_FACTORS_CATALOG`, `MACHINE_SPINDLE_DECEL_REV_PER_S2`, `DeepHolePeckInput`, `DeepHolePeckResult`, `RigidTapInput`, `RigidTapResult`, `HolemakingOverlaySegments`, `HolemakingWorkbenchInput`, `HolemakingWorkbenchResult`, `computeTapDrillDiameterMm()`, `buildParabolicPeckSchedule()`, `evaluateDeepHolePeckDrilling()`, `evaluateRigidTapping()`, `buildHolemakingSchematic2D()`, `buildHolemakingWorkbench()`, `renderDeepHoleAndTapMarkdown()`, `serializeDeepHoleAndTapJson()`, `renderHolemakingWorkbenchMarkdown()`, `serializeHolemakingWorkbenchJson()`).
   - **Binding Hamilton Reconciliation `#2` (Mandatory):**
     - `buildParabolicPeckSchedule`: for BOTH `gundrill-pilot-required-warn` (`(10, 12]D` or `> 12D` w/ TSC) and `extreme-ld-risk-fail` (`> 12D` w/o TSC), lock exact `g83` parabolic triplet **`(Q_1 = 1.0D, decay = 0.75, floor = 0.35D)`** with `while (rem > 1e-9)` termination (reproducing `Trap C10c`'s verified `pecks = 37, q1 = 4.0`).
     - `buildHolemakingSchematic2D`: clamp cylindrical drill shoulder depth to **`Math.max(0, L_hole - h_point)`** so shallow blind holes (`L_hole < h_point`) never draw inverted walls above `y = 0` (`BaseC3` exact **`25.000000 × 27.000000 mm` `<= 1e-4 mm`**).
     - Structure `HOLEMAKING_TOOL_MATERIAL_CATALOG`, `HOLEMAKING_MATERIAL_FACTORS_CATALOG`, and `MACHINE_SPINDLE_DECEL_REV_PER_S2` as clean zero-init-deref `Object.freeze(...)` lookup tables (`sourceTag: 'reference-default'`, flipping strictly to `'owner-calibrated'` on physical shop calibration overrides; forward-ready for Wave 35 `W35-R1a`).
     - `buildHolemakingWorkbench()`: support `'thread-mill-only'`, `'drill-and-tap-only'`, and `'full-holemaking-workbench'`, emitting combined `Export2DDocument` + `exportToSvg` + `exportToDxf({ version: 'AC1015', outputUnits: 'mm' })` (`auditDxf` `0` errors) + 3D `HolemakingOverlaySegments` + multi-dialect NC / Bridgeport DRO `.md` (`findForbiddenCncCodeTokens === 0`) + `K-08 3×` LF-only Markdown/JSON.
   - **Verified `<= 1e-6` Fixtures (`R37` §5.1, `A30` §5.2):**
     - **`BaseC2`:** `hPt=2.553657631`, `ld=2.941176471`, `kc=893.6774490`, `Md=1.210653669`, `P=0.4437277452`, `Fth=732.5172266`, `SFb=308.4781483`, `SFt=20.17719256`, `tier='standard-g81'`, `pecks=1`, `passed: true`.
     - **`BaseC2-deep`:** `pt=135°`, `hPt=1.242640687`, `ld=7.0`, `kc=4192.871185`, `Md=1.509433626`, `Fth=1533.988317`, `SFb=22.01499215`, `SFt=5.691983266`, `tier='deep-peck-g83'`, `pecks=17`, `q1=6.0`, `passed: true`.
     - **`Trap C10a`:** `Fth=692.9759723`, `Fcrit=63.19638768`, `SFb=0.09119564055 < 1.5`, `status='drill-buckling-fail'`, `passed: false`.
     - **`Trap C10b`:** `Md=9.735426423 > 8.0`, `status='drill-spindle-overload-fail'`, `passed: false`.
     - **`Trap C10c`:** `ld=14.0 > 12.0`, `pecks=37`, `q1=4.0`, `status='extreme-ld-risk-fail'`, `passed: false`.
     - **`BaseC3` & `BaseC3-form`:** cutting `recDrill=8.538582131`, `Mtap=2.1515625`, `SFs=12.41099459`, `dzOver=0.9375`, `cBot=3.0625`; forming `recDrill=9.337`, `Mtap=2.498624577`, `dCore=7.706106178`, `SFs=22.29592722` (both `passed: true`, `25.000000 × 27.000000 mm`).
     - **`Trap C11a`:** `actualThreadPct=147.0588235% > 80%`, `status='tap-drill-undersize-seizure-fail'`, `passed: false`.
     - **`Trap C11b` & `Trap C11c`:** Tormach `Mtap=14.24018856 > 8.0` (`'tap-spindle-overload-fail'`); Haas `SFs=1.213004253 < 1.5` (`'tap-torsion-fail'`).
     - **`Trap C12a` & `Trap C12b`:** Tormach `1200 RPM` `dzOver=7.142857143`, `cBot=-5.142857143 < 0` (`'blind-bottom-crash-fail'`, `passed: false`); `350 RPM` `dzOver=0.6076388889`, `cBot=+2.392361111 >= 1.875` (`'ok'`, `passed: true`).
     - **`Trap C12c` & `BaseC3-cal`:** Bridgeport `'manual-mill-no-rigid-tap-warn'` (`passed: true`, `forbiddenCncTokenCount === 0`, `.md`); `BaseC3-cal` (`spindleDecelRevPerS2 = 60`) `tStop=0.1666666667`, `dzOver=1.041666667`, `cBot=1.958333333`, `sourceTag='owner-calibrated'`, `passed: true`.

3. **Subfolder Barrel & Explicit Stryker Vitest Config (`+0 B` App JS):**
   - Export cleanly from `packages/cam/src/holemaking/index.ts`; append `'tests/holemaking/thread-milling-kinematics.test.ts'` & `'tests/holemaking/deep-hole-and-rigid-tap.test.ts'` to `packages/cam/vitest.stryker.config.ts:11-26` (`14 -> 16`); leave `packages/cam/src/index.ts` and `packages/cam/stryker.config.json` untouched!

## Non-Goals

- Do not touch `packages/cam/src/index.ts`, `packages/cam/stryker.config.json`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**`.
- Do not import OCCT WASM, Three.js, DOM, or browser APIs anywhere in `packages/cam/src/holemaking/**` or `packages/cam/tests/holemaking/**`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-18-wave-34-track-b.md`:

```bash
npx vitest run packages/cam/tests/holemaking/thread-milling-kinematics.test.ts packages/cam/tests/holemaking/deep-hole-and-rigid-tap.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run test:coverage  # verify >= 92% V8 line coverage on both new modules
# Run local Stryker against BOTH new modules (explicitly registered in packages/cam/vitest.stryker.config.ts:11-26!)
# Confirm >= 80% mutation kill rate & 0 RuntimeErrors on EACH module:
npx --workspace=@sjcad/cam stryker run --mutate "src/holemaking/thread-milling-kinematics.ts" --concurrency 4
npx --workspace=@sjcad/cam stryker run --mutate "src/holemaking/deep-hole-and-rigid-tap.ts" --concurrency 4
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H30-T3` + `H30-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H30-T3` + `H30-T5`):** Both pure-TS test suites pass `100%` proving `EQ-CAM-016` (`BaseC1`, `BaseC1-ext`, `Trap C7a/b/c`, `Trap C8a/b`, `Trap C9a/b/c`, Reconciliation #1 `UNF-3/8-24` exact `25.4/24`, internal `overallStickoutMm >= threadLengthMm` throw, pass-$k$ `orbitRadiusMm`, climb `G02`/`G03` `I=-R_path, J=0` + Bridgeport `findForbiddenCncCodeTokens === 0`, Reconciliation #2 `R_leftOuter` external non-overlap, `18.500000 × 10.324760 mm` schematic) and `EQ-CAM-017` (`BaseC2`, `BaseC2-deep`, `Trap C10a/b/c`, `BaseC3`, `BaseC3-form`, `Trap C11a/b/c`, `Trap C12a/b/c`, `BaseC3-cal`, Reconciliation #2 `> 10D` peck triplet `(1.0D, 0.75, 0.35D)` / shallow-blind wall clamp, `25.000000 × 27.000000 mm` schematic, 1:1 SVG/AC1015 DXF `auditDxf` `0` errors `<= 1e-4 mm`, `'owner-calibrated'` overrides, `K-08 3×` LF-only determinism across all `3` modes, `P-13 = 0`) to `<= 1e-6`.
2. **Coverage, Mutation & Boundary Pass:** Both new modules (`<= 520 LOC` each) achieve **`>= 92%` V8 line coverage** and **`>= 80%` local Stryker mutation score** with **`0` `RuntimeError`s**, `packages/cam/vitest.stryker.config.ts:11-26` includes all `16` pure-TS test files, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is strictly `+0 B` vs Stage 0A (`<= Stage 0A`, max `484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `7` allowlisted files (`packages/cam/src/index.ts` and `stryker.config.json` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H30-T3`/`H30-T5` CERTIFIED PASS are recorded.
