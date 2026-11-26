# Session Handoff Report — `2026-11-26-wave-2-track-e`

- **Slice ID & Branch:** `M4.3-CORE` (`feat/wave-2-track-e`, Wave 2 Track E off `main` `e2899c9`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~48%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** *(recorded on branch `feat/wave-2-track-e` upon commit/PR creation)*
- **North Star Alignment Check:** `PASS` (100% pure-TS headless `@sjcad/leather`, canonical IEEE-754 `mm`, `leather` precision profile, zero DOM/Three.js/WebGL/`occt-wasm` imports, zero new external npm dependencies, zero third-party ESICUP XML files committed per ADR `011` §6)

## 1. Completed Deliverables

### Workspace Dependency (Sole Wave 2 Owner)
- `packages/leather/package.json` & `package-lock.json` — Added ONLY internal workspace dependency `"@sjcad/interchange": "*"` alongside existing `"@sjcad/kernel": "*"` (zero external npm packages added, `+1` line in each file).

### Parametric Leathercraft Pattern Engine (`packages/leather/src/patterns/`)
- `packages/leather/src/patterns/pattern-schema.ts` — Unified `LeatherPattern2D` schema (R2 §3.4), `LeatherPatternError` structured domain error hierarchy, `DEFAULT_LEATHER_LAYER_MAPPING`, and `leatherPatternToExport2DDocument(...)` bridging patterns to `@sjcad/interchange` `Export2DDocument` semantic layers (`cut`, `stitch`, `score`/`pen`, `crease`, `construction`).
- `packages/leather/src/patterns/seam-allowance.ts` — Variable per-edge seam allowance engine (`applyVariableSeamAllowance`, `hasSelfIntersections`, `measurePerEdgeSeamDistance`) handling mixed `0 / 3 / 4 / 5 / 8 mm` per-edge allowances, all 4 corner joins (`miter` with `miterLimit` clamping, `bevel`, `round`, `notched-v`), Clipper2 `union(..., 'positive')` concave cleanup at `CLIPPER_SCALE = 1e6`, and inward interior hole shrinking with structured `HOLE_COLLAPSED` warnings (`L-02` `BEAT`).
- `packages/leather/src/patterns/gusset-builder.ts` — Neutral-axis perimeter-matched gusset builder (`buildGussetPattern`) supporting `'exterior-flush'`, `'turned-interior'`, and `'accordion'` constructions across `75–230 mm` depths with strict $k \in [0.35, 0.55]$ validation (`INVALID_NEUTRAL_AXIS_FACTOR`), exact 1:1 stitch-hole count synchronization via `generateStitchLine` from `../stitch-line.js`, center registration V-notch at exact $L_{\text{gusset}} / 2$, corner alignment ticks, and accordion pleat `crease` lines (`L-05` `BEAT`).
- `packages/leather/src/patterns/skiving-and-hardware.ts` — `evaluateSkivingZone` for all 4 profiles (`feathered-zero`, `linear-bevel`, `step-lap`, `folded-edge` on `flesh`/`grain`) generating clipped `score`/`pen` zone polygons & `crease` segments; `HARDWARE_PRESET_SPECS`, `createHardwareMarkerFromPreset`, and `evaluateHardwareMarker` for all 11 hardware presets generating CW `cut` hole/slot polygons and CCW `construction` cap-clearance rings.
- `packages/leather/src/patterns/laminated-layers.ts` — `buildLaminatedPatternStack` (`OR-06`) modeling face + liner + optional spring-steel/stainless core with per-layer rough-cut/inset offsets, cross-grain orientation, strict `CORE_STITCH_CLEARANCE_VIOLATION` needle-clearance guard, and `computeStackThicknessBand` integration from `../hide-library.js`.
- `packages/leather/src/patterns/belt-template.ts` — `buildBeltPattern` (`OR-09`, `LG-1`) & `buildBeltTiledExport` (`OR-10`) driving all 6 `OWNER_BELT_WIDTHS_MM` (`25.4–40 mm`), full US `26–60 in` & EU `70–130 cm` size runs (`L = F + S + T`, `A = (n - 1) * p`), `dress` & `heavy-gun` presets, 3 hole shapes, 3+custom tip shapes, 3+custom keeper layouts, optional `OR-06` laminated steel-core layers, and `DEFAULT_LASER_BED_MM` (`1016 × 610 mm`) split-and-register tiled SVG/DXF export via `exportTiled2D`.
- `packages/leather/src/patterns/wallet-template.ts` — `buildWalletPatterns` (`OR-12`, `LG-2`) across `'bifold-turned'`, `'slim-raw-edge'`, and `'custom'` styles enforcing ISO/IEC 7810 ID-1 card & US banknote clearances, turned-edge skiving & creases, and verified 1:1 paired mating stitch counts.
- `packages/leather/src/patterns/watch-strap-template.ts` — `buildWatchStrapPatterns` (`OR-12`, `LG-5`) across `'dress-standard'` (`115/75 mm`, flat & padded taper) and `'heavy-tool'` (`4.0/5.0 mm`) styles with `1.5 mm` spring-bar lug fold skiving zones, buckle tang slot, and fixed/floating keepers.
- `packages/leather/src/patterns/index.ts` — Subpath barrel exporting all pattern APIs.

### Deterministic 2D Hide & Sheet Pattern Nesting Engine (`packages/leather/src/nesting/`)
- `packages/leather/src/nesting/nesting-schema.ts` — `NestingSheetSpec`, `NestablePartInput`, `HideDefectZone`, `GrainLockMode`, `NestedPartPlacement`, and `NestingResult` contracts.
- `packages/leather/src/nesting/geometry-2d.ts` — Zero-dependency pure-TS Mulberry32 PRNG, exact right-angle-snapped rigid transforms, ear-clipping triangulation + Hertel-Mehlhorn convex decomposition, and exact polar-angle $O(m+n)$ convex Minkowski sum (`convexMinkowskiSum`).
- `packages/leather/src/nesting/nfp.ts` — Grain-legal rotation generator (`computeAllowedRotations`, `computeGrainAlignmentErrorDeg`), exact concave/convex `computeExactNfp`, exact `computeExactIfp` (fast rectangle + exact 1D/0D tight-fit + general concave hide via `Polygon2DKernel.minkowskiDiff` + interior defect hole NFP subtraction), and deterministic `NfpCache`.
- `packages/leather/src/nesting/nester.ts` — `nestLeatherPatterns` (`L-03`, `L-04` `BEAT`) performing border erosion + defect subtraction ($H_{\text{usable}}$), clearance pre-inflation ($\delta = \frac{1}{2}(\text{spacing} + \text{kerf})$ + `1 µm` non-zero quantization guard), BLF over exact feasible boundary vertices with 0-area interlocking concave pocket recovery, deterministic multi-seed + 1-opt rotation polish + Seeded Simulated Annealing (Mulberry32), multi-sheet overflow, explicit `unplacedPatternIds` diagnostics, and mandatory exact `Polygon2DKernel` post-verification (`verifiedNonOverlapping` & `verifiedWithinUsableBounds`).
- `packages/leather/src/nesting/index.ts` — Subpath barrel exporting all nesting APIs.

### Golden Verification Test Suites (`packages/leather/tests/{patterns,nesting}/`)
- `packages/leather/tests/patterns/l02-seam-allowance.test.ts` (`2` tests: 50-case `L-02` accuracy/simplicity suite + hole collapse & negative-allowance error traps)
- `packages/leather/tests/patterns/l05-gusset-builder.test.ts` (`3` tests: `L-05` exterior-flush, turned-interior 75–230 mm × $k \in [0.35, 0.55]$, accordion pleats + out-of-range $k$ error traps)
- `packages/leather/tests/patterns/or-templates-and-laminates.test.ts` (`5` tests: `OR-06` skiving/11 hardware presets/laminated steel-core + clearance violation trap, `OR-09` full US 26–60 & EU 70–130 belt matrix, `OR-10` size-60 tiled export over `1016 × 610 mm`, `OR-12` 3 wallet styles & 2 watch-strap styles)
- `packages/leather/tests/nesting/l04-hide-nesting.test.ts` (`2` tests: `L-04` irregular hide with 2 scars + 12 mixed concave/rect panels under `bidirectional-0-180` & tilted `locked-0` + overflow & unplaceable oversized part traps)
- `packages/leather/tests/nesting/l03-nesting-bench.test.ts` (`2` tests: `L-03` programmatic ESICUP-style concave interlocking & exact-tiling benchmarks hitting `>= 95%` utilization with bit-identical seeded determinism)

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Layer 1 (`npm run verify` headless chain — Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`7/7` workspaces, all tsconfigs strict + `exactOptionalPropertyTypes` + `noUncheckedIndexedAccess` + `verbatimModuleSyntax`)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings)
  - `npm run test:unit`: `PASS` (`72/72` files, `433/433` passed, `0` failed, `0` skipped — `@sjcad/kernel` `206`, `@sjcad/interchange` `37`, `@sjcad/leather` `27` [+14 new Track E tests], `@sjcad/horology` `14`, `@sjcad/assembly` `12`, `@sjcad/cam` `3`, `@sjcad/app` `134`; `boundaries.test.ts` `5/5` PASS)
  - `npm run build`: `PASS` (`2.58 s`)
  - `npm run check:bundle`: `PASS` (`P-18`: App JS `264,591 B` / `0.265 MB <= 0.500 MB`, Kernel WASM `4.739 MB <= 5.000 MB`, `0 B` bundle bloat)
  - `L-02` (`BEAT`): `50/50` diverse cases `<= 1e-3 mm` edge offset error, `0` self-intersections (`100%` simple CCW)
  - `L-05` (`BEAT`): `<= 0.01 mm` (`<= 0.05 mm` gate) exterior-flush & turned-interior perimeter match, exact 1:1 stitch-hole count pairing, center V-notch at exact $L/2$
  - `L-04` (`BEAT`): `0` defect overlaps, `0` inflated pairwise overlaps (`+1.1 mm`), grain alignment `< 1e-6 deg` (`<= 1 deg`), bit-identical per seed on irregular hide with 2 scars & 12 panels
  - `L-03` (`MUST-MATCH`): `>= 95%` utilization vs known optimal on programmatic concave interlocking & exact-tiling benchmarks, bit-identical per seed, `0` overlaps
- **Layer 2 (Live Browser Playtest — UI-Touching Slices):** `N/A (kernel-only slice)`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending PR creation & CI run.

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADRs referenced:** ADR `006` (§3), ADR `008` (§2), ADR `011` (`L-02`–`L-05` & §6 license hygiene), ADR `012` (Wave 2 Track E Disjoint Ownership).
- **Subtle geometric edge cases resolved:**
  1. **Convex Minkowski Sum Polar Ordering:** Comparing edge pairs by exact polar angle in `[0, 2π)` rather than `cross2D` eliminates wrap-around ordering corruption when two convex decomposition pieces have edge angles spanning `> 180°` (essential for concave L-shape NFP accuracy).
  2. **Zero-Area Concave Interlocking Pockets:** Including feasible `translatedNfps` vertices unconditionally (not only when `IFP \ NFPs` is empty) recovers exact 0-area interlocking concave slots even when open sheet area remains to the right.
  3. **Tilted-Hide `1 nm` Quantization Kiss Guard:** Adding a `1 µm` (`1e-3 mm`) safety epsilon when `partSpacingMm + laserKerfMm > 0` guarantees exact `0.000000 mm²` pairwise intersection area even after arbitrary non-orthogonal grain rotations (e.g., `0.12 rad`) and independent re-inflation.
  4. **Narrow Sharp-Tip Belt Stitch Offset:** Pre-offsetting narrow (`25.4 mm`) English-point belt contours via `Polygon2DKernel.offset(..., -margin)` before `generateStitchLine` prevents tiny tip Bezier chords from inverting under `4.0–4.5 mm` heavy-gun stitch margins.

## 4. Remaining Work
- None (Track E `M4.3-CORE` is `COMPLETE`; Coordinator will wire root barrel re-exports in `packages/leather/src/index.ts` and ingest `L-02`–`L-05` into `SCORECARD.md` during `chore/wave-2-close`).

## 5. Recommendations for `@planner` / Coordinator
- Merge Track E first in Wave 2 merge sequence (`E -> D -> A -> B -> C`) per `WAVE-2-MANIFEST.md` §3 so `packages/leather/package.json` (`"@sjcad/interchange": "*"`) & `package-lock.json` lock cleanly on `main`.
- During `chore/wave-2-close`, re-export `./patterns/index.js` and `./nesting/index.js` from `packages/leather/src/index.ts` and confirm `run-benchmarks.mjs` records `L-02`, `L-03`, `L-04`, and `L-05` directly into `docs/benchmarks/SCORECARD.md`.
