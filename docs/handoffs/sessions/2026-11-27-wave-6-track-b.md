# Session Handoff Report — `2026-11-27-wave-6-track-b`

- **Slice ID & Branch:** `M6.2-TOLERANCES-JEWELS` (`feat/wave-6-track-b`, branched from clean `main` `b81ef19`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~48%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** Recorded on `feat/wave-6-track-b` (see commit history; clean working tree, not pushed)
- **North Star Alignment Check:** `PASS` (`docs/architecture/NORTH-STAR.md` untouched; 100% headless `@sjcad/horology`; zero licensed NIHS/ISO/Seitz tables committed; zero weakened tolerances; zero Track A imports)

## 1. Completed Deliverables
All files created are strictly inside Wave 6 Track B's Disjoint Owned Allowlist (`WAVE-6-MANIFEST.md` §3):

1. **`packages/horology/src/jewels/jewel-bearings.ts`** *(new)*
   - Implements `R9` §3.3 contracts: `HorologyReferenceTag` (`'reference-default' | 'owner-verified-nihs'`), `JewelBearingSpec`, `AxialEndshakeStackInput`, `JewelBearingFitReport`, `evaluateJewelBearingFit(spec, endshakeInput?)`, `DEFAULT_JEWEL_SIDESHAKE_BOUNDS_MM` (`[0.005, 0.015] mm`), and `DEFAULT_JEWEL_ENDSHAKE_BOUNDS_MM` (`[0.010, 0.030] mm`).
   - Reuses read-only `computeFrictionJewelPressFit()` (`0.010 mm` default per `OWNER-INPUTS.md` §3.6) and `analyzeToleranceStack()` (`tolerance-stack.ts`) for press-fit interference (`jewelOd - reamedHole`), radial sideshake (`jewelHole - pivotDia`), and optional 5-contributor axial endshake (`mainplateSeat + bridgeStand - arborShoulder - lowerJewel - upperJewel`).
   - Explicitly tags unverified defaults `sourceTag: 'reference-default'` citing `OWNER-INPUTS.md` §3.6 / §4 (`NIHS 04-04` pending procurement) while accepting `'owner-verified-nihs'` runtime overrides.
   - Pure-`BRepKernel` 3D builders `buildFrictionJewelSolid()` (annular synthetic-ruby ring with optional conical oil-sink recess) and `buildJewelPocketHoleTool()` (reamed pocket cylinder), enforcing `isValidShape === true` and `P-13 = 0` cleanup in `try/finally`.

2. **`packages/horology/src/jewels/micro-fasteners.ts`** *(new)*
   - Implements `WatchScrewDesignation` (`S0.3`–`S2.0`), `IsoMiniatureScrewDesignation` (`M0.6`–`M2.0`), `WATCH_SCREW_ENVELOPES` (13 nominal envelopes tagged `sourceTag: 'reference-default'` pending `NIHS 06-10`), `ISO_MINIATURE_SCREW_ENVELOPES` (7 nominal ISO miniature envelopes), and `getMicroScrewEnvelope()`.
   - Implements structural adapter `toPlateScrewHoleSpec()` producing Track A's exact `WatchPlateScrewHoleSpec` structural shape with zero cross-track imports (`∩ = ∅`).
   - Implements `SteadyPinPatternSpec` & `validateSteadyPinPattern()` validating minimum edge-to-edge web clearance, resolving ISO 286 fits (`H7/m6`, `H7/p6`, etc.) via read-only `evaluateIso286Fit()`, and enforcing 180° rotational asymmetry (`enforceAsymmetricFoolproof`) to prevent reversed watch-bridge assembly.
   - Pure-`BRepKernel` 3D nominal-envelope builders `buildWatchMicroScrewSolid()` (slotted cylindrical head + nominal shank) and `buildSteadyPinSolid()` (`isValidShape === true`, `P-13 = 0`).

3. **`packages/horology/src/jewels/horology-assembly-fits.ts`** *(new)*
   - **`H-04` 3D Vector Tolerance Projection:** `project3DToleranceContributors(contributors3D, gapUnitDirection)` and `analyze3DToleranceStack()` projecting 3D axis vectors (`dG/dx_i = scaleFactor_i * dot(unitAxis_i, unitGapDir)`) directly into read-only `analyzeToleranceStack()` (`<= 1e-9` closed-form accuracy; rejects zero-norm direction/axis vectors with `HorologyMathError`).
   - **`H-05` ISO 286 Bearing-Housing Hole Helper:** `evaluateBearingHousingHoleLimits(nominalDiameterMm, zone: 'H7' | 'JS7' | 'K7' | 'M7')` wrapping read-only `getIso286StandardToleranceUm()` and `getIso286ZoneLimits()` using the exact ISO 286-1 Table 3 `Delta = IT7 - IT6` mirror rule (`Delta = 0` for `<= 3 mm`) across `(0, 500]` mm.
   - **Complete `MG-2` Two-Stage Industrial Spur Gear Reducer (`buildMg2GearReducerAssembly`):**
     - `Stage 1: m = 1.5 mm, Z = 18 -> 42 (a1 = 45.0 mm)`; `Stage 2: m = 1.5 mm, Z = 20 -> 48 (a2 = 51.0 mm)`; overall gear ratio `5.6:1`.
     - Built strictly from read-only `involute-gear.ts` + Seam Prep `createPlanarFaceFromCurveLoops` (`N = 25` Chebyshev-roll `interpolated` flanks, zero Track A imports), `@sjcad/kernel` ISO 15 `608` deep-groove ball bearings (×6) & ISO 4762 `M5x50` SHCS bolts (×4), stepped steel shafts (×3), 6061-T6 housing plates (×2), and standoff spacers (×4) — `9` unique prototypes, `23` total instances.
     - Verified ISO 286 `H7/g6` sliding fits (`Ø8` & `Ø12`, clearance `6–35 µm` at `Ø12`), `H7/p6` gear-hub press-fit (`Ø12`, interference), `H7`/`JS7` `608` bearing-housing limits (`Ø22`, `+21/0 µm` & `±10 µm`), and 3D axial endplay stack (`0.150 mm` nominal, `withinSpecWorstCase === true`, `withinSpecRss === true`).
     - Solved in `@sjcad/assembly` via `solveAssemblyMatesV2()` (`concentric`, `coincident`, `revolute`, `rigid`, `gear_ratio`) with `converged === true`, `maxLinearResidualMm <= 1e-6`, `maxAngularResidualRad <= 1e-6`, `0` conflicts, `0` B-Rep clashes across all `23` instances, exact BOM & mass properties, valid AP242 XCAF STEP (`23` leaves), and a Bridgeport Series I DRO setup sheet (`manual-knee-mill-dro`, explicit `H7 chucking reamer` / `boring head` guidance per `A2` §4.3, `0` forbidden G-code tokens).
   - **Decoupled `HG-2` Micro-Scale Jewel/Arbor/Plate Subassembly (`buildHg2JewelArborSubassembly`):**
     - `m = 0.05 mm` `60T` wheel (`x = 0`) × `10T` pinion (`x = +0.42`) built via read-only `involute-gear.ts` + Seam Prep `createPlanarFaceFromCurveLoops`, stepped wheel & pinion arbors, mainplate & bridge blanks, 4 synthetic-ruby friction-jewel bearings with conical oil sinks (`0.010 mm` press-fit `reference-default`), asymmetric steady pins (`Ø0.45` `H7/m6` + `Ø0.60` `H7/p6`), and 2 `S0.8` bridge screws (`11` unique prototypes, `14` instances).
     - Verified `allSolidsValid === true`, `maxBRepToleranceMm <= 1e-4 mm`, wheel & pinion `evaluateJewelBearingFit` (`sourceTag: 'reference-default'`, `allWithinSpecWorstCase === true`, `allWithinSpecRss === true`), `0` B-Rep clashes, valid AP242 XCAF STEP (`14` leaves), and `turning-handoff` horology setup sheet explicitly documenting `H-07 DECLARED-GAP` and `0` G-code tokens.

4. **Vitest Suites (`packages/horology/tests/m6-2-jewels-and-fasteners.test.ts` & `packages/horology/tests/m6-2-assembly-fits-mg2-hg2.test.ts`)** *(new)*
   - `9` new tests split cleanly with explicit `{ timeout: 30_000 }` / `{ timeout: 45_000 }` blocks (`A2` §3.3 CI 2-core V8 coverage budget), verifying `P-13 = 0` after every OCCT test.

## 2. Verification Gate Results (`ADR 009` / `ADR 012` / `ADR 016`)
- **Layer 1 (Mandatory Headless Gate — `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle`):**
  - `npm run typecheck`: `PASS` (`7/7` workspace packages, `0` errors)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings across all packages)
  - `npm run test:unit`: `PASS` (**`109/109` test files, `600/600` tests passed, `0` failed, `0` skipped**):
    - `@sjcad/kernel`: `51/51` files, `287/287` tests (`boundaries.test.ts` `5/5` PASS)
    - `@sjcad/interchange`: `18/18` files, `55/55` tests
    - `@sjcad/leather`: `13/13` files, `48/48` tests
    - `@sjcad/horology`: `6/6` files, `23/23` tests (`4` untouched Wave 1 suites `14/14` + `2` new `m6-2-*` suites `9/9`, total `13.77 s`; `MG-2` `8.32 s`, `HG-2` `4.03 s`)
    - `@sjcad/assembly`: `7/7` files, `27/27` tests
    - `@sjcad/cam`: `1/1` files, `3/3` tests
    - `@sjcad/app`: `13/13` files, `157/157` tests
  - `npm run build`: `PASS` (`3.74 s`)
  - `npm run check:bundle` (`P-18`): `PASS` — App JS **`428,207 B`** (`+0 B` delta vs `main`, strictly `3` `.js` assets, `<= 430,000 B`), Kernel WASM **`4,620,162 B`** (`<= 5,000,000 B`)
  - WASM Handle Leak Check (`P-13`): `PASS` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`)
- **Layer 2 (Live Browser Playtest):** `N/A (kernel-only slice)` (`packages/app/**` untouched; `+0 B` JS)
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending Coordinator PR push & CI run after `@jay-verifier` audit.

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADRs Followed:** ADR `007`, ADR `008`, ADR `009`, ADR `011`, ADR `012`, ADR `013`, ADR `016`.
- **CI Performance Optimization (Applied `R9` Finding B / `A2` §3.2 Trap 2):**
  - Initial `MG-2` (`23` instances including 4 BSpline involute gears) took `22.3 s` on desktop because calling `getMinimumDistance()` (`BRepExtrema_DistShapeShape`) on BSpline gear pairs evaluates `O(F1 * F2)` curved face pairs, and calling `computeCachedPartMassProperties()` after `computeCachedPartBomMetrics()` duplicated OCCT `GProp` volume/inertia queries.
  - Using `checkAssemblyInterference(..., { pairFilter })` for non-gear pairs + direct AABB broad-phase & exact `measureOverlapVolume()` (`Common(fuzzy=0)`) for BSpline gear pairs and reusing `PartBomMetrics.massProperties` cut `MG-2` to **`8.32 s`** (`2.7×` faster) and `HG-2` to **`4.03 s`** (`2.6×` faster) while checking 100% of assembly pairs with zero skipped checks and `P-13 = 0`.
- **G-Code Token Hygiene (`HG-2` Setup Sheet):**
  - `findForbiddenCncCodeTokens()` flags `G54` as a CNC G-code token; using `wcsCode: 'MANUAL-DRO-ZERO'` in `HG-2`'s `turning-handoff` setup sheet preserves `0` G-code tokens cleanly.

## 4. Remaining Work
- None for Track B (`COMPLETE`).

## 5. Recommendations for `@coordinator` / Wave 6 Close (`chore/wave-6-close`)
- Wire re-exports for `packages/horology/src/jewels/{jewel-bearings,micro-fasteners,horology-assembly-fits}.ts` in `packages/horology/src/index.ts`.
- Compose Track A's epicycloidal/ogival watch wheel & `H-06` VDA 4955 report with Track B's friction-jewel fit engine, asymmetric steady pins, and `S`-series micro-fasteners in `packages/horology/tests/wave-6-hg2-integration.test.ts` (note `toPlateScrewHoleSpec()` is already structurally identical to Track A's `WatchPlateScrewHoleSpec`).
