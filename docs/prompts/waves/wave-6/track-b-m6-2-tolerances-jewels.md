# Wave 6 — Track B (`M6.2-TOLERANCES-JEWELS`): Jewel Bearings, Watch Micro-Fasteners, 3D Tolerance Projection, `MG-2` Gear Reducer Closer & `HG-2` Jewel/Arbor Subassembly

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (100% immutable charter: canonical `mm`/`rad`, right-handed Z-up, 3 precision profiles `horology`/`machining`/`leather`, strict headless separation — zero Three.js/DOM/browser-storage/`occt-wasm` imports in `@sjcad/horology`)
- `docs/architecture/OWNER-INPUTS.md` (§3.6 `0.01 mm` friction-jewel default rule pending `NIHS 04-04`/Seitz table, §4 `NIHS 04-04` & `NIHS 06-10` license rule — zero licensed tables committed, §5.2 `MG-2` two-stage gear reducer, §5.3 `HG-2` wheel-and-pinion pair with arbors and jewel seats)
- `docs/research/R9-m6-1-m6-2-horology-gears-tolerances-and-w6-ui.md` (§3.3 exact `JewelBearingSpec`, `AxialEndshakeStackInput`, `JewelBearingFitReport`, `WatchScrewEnvelope`, `SteadyPinPatternSpec`, `MG-2` & `HG-2` contracts, §4.2 standards & license hygiene matrix, §5 `H-04`/`H-05`/`MG-2`/`HG-2` oracles)
- `docs/analysis/A2-wave-6-bundle-reclamation-and-horology-readiness.md` (§3.3 CI 2-core V8 coverage `45_000 ms` timeout splitting for `MG-2`/`HG-2`, §4.2 `HG-2` `H-07` turning handoff & `0.01 mm` jewel defaults, §4.3 `MG-2` `H7/g6` & `H7/p6` Bridgeport DRO reamer/boring-head shop guidance)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/012-multi-team-wave-architecture.md`, `docs/decisions/016-m6-horology-and-wave-6-architecture.md`, and `docs/prompts/waves/wave-6/WAVE-6-MANIFEST.md`
- Existing verified seams on `main` (after `chore/wave-6-seam-prep`, which added acyclic `@sjcad/assembly` and `@sjcad/interchange` deps to `packages/horology/package.json`):
  - `packages/horology/src/iso-286.ts` *(read-only)*: `evaluateIso286Fit`, `getIso286ZoneLimits`, `getIso286StandardToleranceUm`, `computeFrictionJewelPressFit`, `DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM`, `HorologyMathError`
  - `packages/horology/src/tolerance-stack.ts` *(read-only)*: `analyzeToleranceStack`, `ToleranceContributor`, `ToleranceStackInput`, `ToleranceStackAnalysis`
  - `packages/horology/src/involute-gear.ts` *(read-only)*: `computeInvoluteGearGeometry`, `analyzeInvoluteGearPair`, `sampleInvoluteFlank`
  - `packages/kernel/src/port/brep-kernel.ts` *(read-only `BRepKernel` methods & types)*: `PlanarCurve2DSegment`, `createPlanarFaceFromCurveLoops`, `extrudeShape`, `createCylinder`, `createBox`, `booleanCut`, `booleanFuse`, `isValidShape`, `getShapeMaxTolerances`, `getActiveShapeCount`, `getWasmShapeCount`
  - `packages/kernel/src/index.ts` *(read-only)*: `createOcctWasmKernel`, `buildIsoFastener`, `ISO_FASTENER_ENVELOPES`, `buildDeepGrooveBearing`, `ISO_DEEP_GROOVE_BEARINGS`, `ISO_METRIC_THREADS`
  - `packages/assembly/src/index.ts` *(read-only)*: `AssemblyDocument`, `solveAssemblyMatesV2`, `applySolvedPosesToAssembly`, `checkAssemblyInterference`, `extractAssemblyBom`, `computeAssemblyMassProperties`, `createSE3`, `identityMat3`
  - `packages/interchange/src/index.ts` *(read-only)*: `exportAssemblyToXcafStep`, `createManufacturingSetupSheet`, `renderSetupSheetMarkdown`, `serializeSetupSheetJson`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-6-track-b` (Swarm `workspace: "share"` or `../sjcad-wave-6-track-b`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Context Budget:** Target `50–60%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-6-track-b.md`).
- **Owned Allowlist (only create/edit these paths):**
  - `packages/horology/src/jewels/jewel-bearings.ts` *(new)*
  - `packages/horology/src/jewels/micro-fasteners.ts` *(new)*
  - `packages/horology/src/jewels/horology-assembly-fits.ts` *(new)*
  - `packages/horology/tests/m6-2-*.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-6-track-b.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks A/C — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/horology/src/index.ts` *(Coordinator wires re-exports in `chore/wave-6-close`; tests import directly from new module paths)*
  - `packages/horology/src/{involute-gear,iso-286,tolerance-stack}.ts`, `packages/horology/src/{gears,horology-parts,quality}/**`, `packages/horology/package.json`, `packages/horology/tsconfig*.json`, `packages/horology/vitest.config.ts`, `packages/horology/tests/{involute-gear,iso-286,tolerance-stack,smoke}.test.ts`
  - `packages/kernel/**`, `packages/assembly/**`, `packages/interchange/**`, `packages/leather/**`, `packages/cam/**`, `packages/app/**`
  - `docs/handson/**`, `wasm/**`, root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, deliver the complete headless `M6.2` Jewel Bearing, Watch Micro-Fastener, and Assembly Tolerance/Fit Suite inside `@sjcad/horology` — reusing read-only `iso-286.ts`, `tolerance-stack.ts`, and `involute-gear.ts` with zero Track A coupling to ship friction-jewel press-fit/sideshake/endshake stacks + 3D B-Rep jewel/pocket geometry, nominal `S0.3`–`S2.0` & ISO `M0.6`–`M2` micro-fasteners & steady-pin patterns, 3D linear tolerance projection (`H-04 <= 1e-9`), complete end-to-end **`MG-2`** (two-stage gear reducer connecting `M5.2` mates + `H7/g6` & `H7/p6` fits + BOM + `0` clashes + AP242 STEP + Bridgeport DRO sheet), and the **`HG-2`** jewel/arbor/plate subassembly & STEP/setup handoff (`H-07` `DECLARED-GAP`, `P-13 = 0`, `+0 B` App JS).

## Technical Specification

1. **Friction-Jewel Bearings, Press-Fit, Sideshake/Endshake & 3D B-Rep Builder (`packages/horology/src/jewels/jewel-bearings.ts`):**
   - Implement `R9` §3.3 contracts: `HorologyReferenceTag` (`'reference-default' | 'owner-verified-nihs'`), `JewelBearingSpec`, `AxialEndshakeStackInput`, `JewelBearingFitReport`, and `evaluateJewelBearingFit(spec, endshakeInput?): JewelBearingFitReport`.
   - Reuse read-only `computeFrictionJewelPressFit()` (`0.010 mm` default per `OWNER-INPUTS.md` §3.6) and `analyzeToleranceStack()` (`tolerance-stack.ts`):
     - Compute `pressFitStack` (`jewelOd - reamedHole`, verifying positive interference across worst-case/RSS), `sideshakeStack` (`jewelHole - pivotDia` against `[0.005, 0.015] mm` default `reference-default`), and optional `endshakeStack` (mainplate seat + bridge stand - arbor shoulder-to-shoulder - lower/upper jewel protrusions against `[0.010, 0.030] mm` default `reference-default`).
     - Tag every unverified default explicitly `sourceTag: 'reference-default'` with citation note referencing `OWNER-INPUTS.md` §3.6 / §4 (`NIHS 04-04` pending purchase); accept explicit owner overrides (`sourceTag: 'owner-verified-nihs'`).
   - Implement pure-`BRepKernel` 3D builders (`buildFrictionJewelSolid(kernel, spec, origin?)` and `buildJewelPocketHoleTool(kernel, spec, origin?)`) producing valid annular synthetic-ruby jewel rings (optional chamfered oil-sink recess) and reamed pocket cylinders (`isValidShape === true`, `P-13 = 0`).

2. **Watch Micro-Fasteners & Steady-Pin Patterns (`packages/horology/src/jewels/micro-fasteners.ts`):**
   - Implement `R9` §3.3 `WatchScrewDesignation` (`S0.3`..`S2.0`) and `WatchScrewEnvelope` (`WATCH_SCREW_ENVELOPES`, explicitly tagged `sourceTag: 'reference-default'` pending `NIHS 06-10`; zero copyrighted thread tolerance tables committed!) PLUS ISO metric miniature screw envelopes (`M0.6`, `M0.8`, `M1.0`, `M1.2`, `M1.4`, `M1.6`, `M2.0`).
   - Implement `SteadyPinPatternSpec` & `validateSteadyPinPattern(spec)` checking minimum edge-to-edge pin clearance, ISO 286 fit resolution (`H7/m6` or `H7/p6` via `evaluateIso286Fit`), and optional `enforceAsymmetricFoolproof` (verifying 180° rotational asymmetry around centroid so watch bridges cannot be installed backwards!).
   - Provide pure-`BRepKernel` 3D nominal-envelope builders (`buildWatchMicroScrewSolid(kernel, designation, lengthMm, origin?)` and `buildSteadyPinSolid(kernel, diameterMm, lengthMm, origin?)`, `isValidShape === true`, `P-13 = 0`), plus a structural adapter `toPlateScrewHoleSpec(...)` matching Track A's plate-hole shape without importing Track A!

3. **3D Vector Tolerance Projection, `MG-2` Closer & `HG-2` Subassembly (`packages/horology/src/jewels/horology-assembly-fits.ts`):**
   - **3D Linear Sensitivity Projection (`H-04`):** Implement `project3DToleranceContributors(contributors3D, gapUnitDirection): ToleranceContributor[]` projecting 3D axis vectors (`dG/dx_i = dot(axisVec_i, unitGapDir)`) directly into read-only `analyzeToleranceStack()`, plus optional ISO 286 bearing-housing hole helper (`evaluateBearingHousingHoleLimits(nominalDiameterMm, zone: 'H7' | 'JS7' | 'K7' | 'M7')` wrapping `getIso286StandardToleranceUm` & `getIso286ZoneLimits`).
   - **Complete `MG-2` Golden Project Builder (`buildMg2GearReducerAssembly(kernel, options?)`):**
     - Build a complete two-stage industrial spur gear reducer (`Stage 1: m = 1.5 mm, Z = 18 -> 42`; `Stage 2: m = 1.5 mm, Z = 20 -> 48`, gear profiles constructed from read-only `involute-gear.ts` + Seam Prep `createPlanarFaceFromCurveLoops` -> `extrudeShape` so zero Track A imports exist!) + 3 stepped steel shafts + `@sjcad/kernel` ISO 15 `608` ball bearings + ISO 4762 `M5` housing fasteners + aluminum housing plates.
     - Verify ISO 286 **`H7/g6`** sliding shaft/bore fits (`H-05`), **`H7/p6`** gear-hub interference fits, and axial shaft endplay stack (`H-04`).
     - Assemble in `@sjcad/assembly` `AssemblyDocument` with real `M5.2` mates (`concentric`, `coincident`, `revolute`, `gear_ratio`), solve via `solveAssemblyMatesV2()` (`A-02 <= 1e-6 mm`/`rad`), apply solved poses (`applySolvedPosesToAssembly`), run `checkAssemblyInterference()` (`0` clashes, `P-13 = 0`), extract `extractAssemblyBom()` + `computeAssemblyMassProperties()`, export AP242 XCAF STEP via `exportAssemblyToXcafStep()`, and generate a Bridgeport DRO setup sheet (`createManufacturingSetupSheet` in `'manual-knee-mill-dro'` mode with explicit `H7` chucking-reamer / boring-head shop advisory per `A2` §4.3 and `0` G-code tokens!).
   - **`HG-2` Arbor, Jewel-Seat & Plate Subassembly Builder (`buildHg2JewelArborSubassembly(kernel, options?)`):**
     - Build a micro-scale wheel-and-pinion pair (using read-only `involute-gear.ts` `m = 0.05 mm` `Z = 60` & `Z = 10` + Seam Prep `createPlanarFaceFromCurveLoops` — zero Track A imports!) mounted on stepped arbors between a mainplate and bridge with friction-jewel bearings (`0.010 mm` press-fit default), steady pins, and `S0.8` screws.
     - Verify `evaluateJewelBearingFit` (press-fit, radial sideshake, axial endshake within spec), valid solids (`maxTol <= 1e-4 mm`), zero interference in `@sjcad/assembly`, AP242 XCAF STEP export, and companion horology setup sheet (`H-07` turning handoff explicitly noting `DECLARED-GAP` for Swiss-type turning CAM and `0` G-code tokens; `P-13 = 0`).

4. **CI-Safe Vitest Suites (`packages/horology/tests/m6-2-*.test.ts`):**
   - Split heavy multi-solid tests (`MG-2` reducer vs `HG-2` subassembly) into separate `it(...)` blocks with explicit **`{ timeout: 45_000 }`** (`A2` §3.3 CI 2-core V8 coverage budget!) and assert `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13 = 0`) after every test.
   - Verify:
     - `H-04` 3D vector-projected tolerance stack (`<= 1e-9` vs closed form) + jewel press-fit, sideshake, and axial endshake stacks (`withinSpecWorstCase`/`withinSpecRss`, `sourceTag === 'reference-default'` vs `'owner-verified-nihs'`).
     - `H-05` `MG-2` `H7/g6` sliding, `H7/p6` press-fit, and `JS7`/`K7`/`M7` bearing-housing zones match ISO 286-1 tables 100%.
     - All `S0.3`–`S2.0` + `M0.6`–`M2` micro-fastener envelopes, steady-pin asymmetric foolproof validation, and 3D nominal solids (`isValidShape === true`, `P-13 = 0`).
     - End-to-end **`MG-2`** two-stage gear reducer (`A-02 <= 1e-6`, `0` clashes, exact BOM & mass, valid AP242 STEP, `0` G-code Bridgeport DRO sheet, `P-13 = 0`).
     - End-to-end **`HG-2`** jewel/arbor/plate subassembly (`isValidShape === true`, jewel press-fit/sideshake/endshake PASS, `0` clashes, valid AP242 STEP + horology setup sheet, `P-13 = 0`).

## Non-Goals
- Do not modify `packages/horology/src/{index,involute-gear,iso-286,tolerance-stack}.ts`, `packages/horology/package.json`, `packages/horology/src/{gears,horology-parts,quality}/**`, `packages/kernel/**`, `packages/assembly/**`, `packages/interchange/**`, or `packages/app/**`.
- Do not commit licensed `NIHS 04-04`, `NIHS 06-10`, Seitz, or copyrighted ISO table text; always tag unverified defaults `sourceTag: 'reference-default'`.
- Do not implement Swiss-type turning G-code CAM (`H-07` stays `DECLARED-GAP`).

## Verification Protocol
- Run full headless checks and verify diff isolation:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  git diff --name-only main..HEAD
  ```
- Confirm `boundaries.test.ts` (`5/5`), all existing `iso-286.test.ts`/`tolerance-stack.test.ts`/`involute-gear.test.ts` tests pass untouched, `packages/app/dist/assets/` JS size changes by `+0 B` (`<= 430,000 B`), and `P-13 = 0` leaks.
- Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-6-track-b.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md` recording `MG-2` mate residuals/BOM/fits and `HG-2` press-fit/sideshake/endshake verification metrics.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass (`0` errors, `0` warnings, `0` skipped); `m6-2-*.test.ts` passes 3D vector tolerance projection (`<= 1e-9`), friction-jewel press-fit/sideshake/endshake stacks + 3D jewel/pocket B-Rep, `S0.3`–`S2.0`/`M0.6`–`M2` micro-fasteners & steady-pin patterns, end-to-end **`MG-2`** two-stage gear reducer (`A-02 <= 1e-6`, `H7/g6` & `H7/p6` fits, `0` clashes, BOM, AP242 STEP, `0` G-code Bridgeport DRO sheet), and **`HG-2`** jewel/arbor/plate subassembly (`0` clashes, AP242 STEP + horology setup sheet), all with `P-13 = 0`.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `@sjcad/horology` stays 100% headless (`boundaries.test.ts` `5/5` PASS, `0` `occt-wasm` imports), zero licensed NIHS/ISO tables committed, existing `packages/horology/src/{index,involute-gear,iso-286,tolerance-stack}.ts` & `package.json` untouched, zero imports from Track A's new modules, App JS delta is `+0 B` (`<= 430,000 B`), and `git diff --name-only main..HEAD` touches exclusively Track B's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Pivot diameter `>=` jewel hole diameter (zero/negative sideshake), negative press-fit interference, symmetric 2-pin bridge patterns when `enforceAsymmetricFoolproof: true`, zero-norm 3D gap direction vectors, or out-of-range ISO 286 diameters are rejected with structured `HorologyMathError`s or explicit out-of-spec warnings without mutating input specs or leaking any WASM shape handles (`P-13 = 0`).
