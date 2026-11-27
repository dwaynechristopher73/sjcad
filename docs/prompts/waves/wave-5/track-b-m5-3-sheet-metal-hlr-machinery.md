# Wave 5 — Track B (`M5.3-SHEET-HLR`): Parametric Sheet Metal (`U-07`/`MG-1`), Analytic `libTKHLR.a` 2D Projections (`D-01`), ISO Machinery Libraries & Bridgeport DRO Setup Package (`OR-04`/`MG-3`)

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`/`rad`, right-handed Z-up, 3 precision profiles `horology`/`machining`/`leather`, strict headless kernel separation — zero DOM/Three.js/browser-storage imports; `occt-wasm` strictly forbidden outside `occt-wasm-kernel.ts`)
- `docs/architecture/OWNER-INPUTS.md` (§2 Bridgeport Series I `9×42 in` table / `~30×12×16 in` travel / 2-3 axis DRO / zero G-code, perforated casting flasks `2.5×4`, `3×5`, `4×6 in`; §4 rule: never commit licensed ISO tolerance tables — nominal envelopes only; §5.2 `MG-1` hopper & `MG-3` fixture plate)
- `docs/research/R8-m5-2-mates-m5-3-sheet-metal-hlr.md` (§3.3 exact sheet-metal/machinery/HLR/setup-package contracts, §4.2.1 exact `BA`/`OSSB`/`BD`/hem formulas & dual 3D/2D bend-tree builder, §4.2.2 verified `libTKHLR.a` `projectShapeHlr` + 4 normalization rules + 3rd/1st-angle sheet layout, §4.2.3 ISO fasteners/bearings/structural profiles & setup package, §5 `U-07`/`D-01`/`OR-04`/`MG-1`/`MG-3` oracles)
- `docs/analysis/A1-wave-5-compute-bundle-and-shop-readiness.md` (§3.1 Bridgeport DRO 6 shop-floor upgrades incl. tool-grouped pass schedule, `ABS`/`INC` columns, Bolt-Circle `PCD` summary, `762×305×406 mm` travel check, safe CNC G/M-code regex allowing `M3`–`M24` threads; §3.2 air-bending reference K-factors & DFM warnings with `TODO-OWNER` honesty; §3.3 perforated flask fit advisory)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/012-multi-team-wave-architecture.md`, `docs/decisions/015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md`, and `docs/prompts/waves/wave-5/WAVE-5-MANIFEST.md`
- Existing verified seams on `main` (after `chore/wave-5-seam-prep`):
  - `packages/kernel/src/port/brep-kernel.ts` *(read-only)*: `projectShapeHlr`, `extrudeShape`, `revolveShape`, `createPlanarFaceFromProfile`, `booleanFuse`, `booleanCut`, `splitShapeWithPlane`, `transformShape`, `createThreadGrooveShape`, `makeCompound`, `isValidShape`, `getVolume`, `getBoundingBox`, `releaseShape`, `getActiveShapeCount`, `getWasmShapeCount`
  - `packages/kernel/src/features/hole-thread-builder.ts` *(read-only)*: `ISO_METRIC_THREADS`, `extractHoleDroMetadata`, `HoleFeatureSpec`, `IsoMetricThreadDesignation`
  - `packages/interchange/src/2d/{export-2d-ir,dxf-exporter,svg-exporter,clipper2-polygon-kernel}.ts` *(read-only)*
  - `packages/interchange/src/3d/{setup-sheet,cax-if-postprocessor,step-roundtrip}.ts` *(only `setup-sheet.ts` is editable by Track B — strictly backward-compatible additive changes!)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-5-track-b` (Swarm `workspace: "share"` or `../sjcad-wave-5-track-b`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Context Budget:** Target `55–63%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-5-track-b.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/sheet-metal/**` *(new dir: `sheet-metal-schema.ts`, `bend-math.ts`, `sheet-metal-builder.ts`, `index.ts`)*
  - `packages/kernel/src/machinery/**` *(new dir: `fasteners.ts`, `bearings.ts`, `structural-profiles.ts`, `index.ts`)*
  - `packages/interchange/src/2d/hlr-projection.ts` *(new)*
  - `packages/interchange/src/2d/sheet-metal-export.ts` *(new)*
  - `packages/interchange/src/3d/setup-sheet.ts` *(strictly backward-compatible additive `OR-04` Bridgeport DRO & `OR-03` flask-fit enhancements)*
  - `packages/interchange/src/3d/setup-package.ts` *(new)*
  - `packages/kernel/tests/m5-3-*.test.ts`
  - `packages/interchange/tests/2d/m5-3-*.test.ts`
  - `packages/interchange/tests/3d/m5-3-*.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-5-track-b.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks A/C — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts`, `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/interchange/src/3d/index.ts` *(Coordinator wires re-exports in `chore/wave-5-close`; tests import from subpath `index.ts` or module paths directly)*
  - `packages/kernel/package.json`, `packages/kernel/src/{adapter,port,document,features,parameters,surfacing,sketch,topology,datum,precision,quality,bench}/**`, `packages/kernel/scripts/**`, `packages/kernel/tests/{boundaries,bench-perf,bench-group-*,wave-5-seam-prep}.test.ts`
  - `packages/interchange/package.json`, `packages/interchange/src/2d/{clicker-die,clipper2-polygon-kernel,dxf-exporter,dxf-importer,export-2d-ir,hpgl-exporter,kerf-library,knife-kinematics,polygon-kernel,svg-exporter,tiled-export}.ts`, `packages/interchange/src/3d/{cax-if-postprocessor,mesh-watertight,shrink-presets,step-roundtrip,stl-exporter,threemf-exporter,xcaf-assembly,zip-writer}.ts`
  - `packages/assembly/**`, `packages/leather/**`, `packages/horology/**`, `packages/cam/**`, `packages/app/**`
  - `docs/handson/**`, `wasm/**`, root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, deliver the complete headless `M5.3` Industrial Machinery & Sheet-Metal Suite across `@sjcad/kernel` and `@sjcad/interchange` — shipping dual 3D/2D parametric sheet metal (`U-07 <= 1e-6 mm`, unblocking **`MG-1`** hopper), exact analytic orthographic HLR 2D projections (`D-01 <= 1e-4 mm`, `D-02` `DECLARED-GAP`), pure-`BRepKernel` ISO fasteners/bearings/structural profiles, and the upgraded Bridgeport Series I DRO / AP242 `MachiningSetupPackage` (`OR-04`, zero G-code tokens, completing **`MG-3`**) with `K-08` determinism and `P-13 = 0` handle leaks.

## Technical Specification

1. **Parametric Sheet Metal Engine (`packages/kernel/src/sheet-metal/**` + `packages/interchange/src/2d/sheet-metal-export.ts`):**
   - Implement `R8` §3.3 & §4.2.1 in `sheet-metal-schema.ts`, `bend-math.ts`, and `sheet-metal-builder.ts` (zero `occt-wasm` imports — pure `BRepKernel` only):
     - Exact IEEE-754 `mm`/`rad` bend calculations: `BA = θ(R_i + K·t)`, `OSSB = tan(θ/2)(R_i + t)`, `ISSB = tan(θ/2)·R_i`, `BD = 2·OSSB - BA`, `L_flat = L_1 + L_2 - BD`, explicit `bend_allowance` / `bend_deduction` overrides, and `open`/`closed`/`teardrop`/`rolled` hem formulas (`<= 1e-12 mm` vs `U-07 <= 1e-6 mm`).
     - Export reference air-bending alloy presets (`SHEET_METAL_MATERIAL_PRESETS`: Mild Steel `K=0.40`, 304 SS `K=0.44`, 5052-H32 `K=0.40`, 6061-T6 `K=0.45`, each explicitly tagged `source: 'reference-default'` per `A1` §3.2) and structured DFM advisories (min inside radius e.g. `6061-T6 R_i < 2T`, min straight flange `4T + R_i`, hole-to-bend tangent `2T + R_i`, bend/corner reliefs).
     - Validate bend tree (reject cycles, bad edge index, `t <= 0`, `R_i <= 0`, `lengthMm - OSSB <= 0`), handle `material_inside` / `material_outside` / `bend_outside`, trapezoidal miter angles (`startMiterAngleRad`/`endMiterAngleRad`), cutouts, bend reliefs (`rectangular`/`obround`/`tear`), and corner reliefs (`circular`/`square`/`bend_waist`).
     - Emit both a valid manifold 3D bent B-Rep solid (`kernel.isValidShape(bentSolidId) === true`, fusing with `profile.booleanFuzzyToleranceMm`, releasing all temporary handles so `P-13 = 0`) and exact analytical 2D `SheetMetalFlatPattern`.
   - In `packages/interchange/src/2d/sheet-metal-export.ts`, define a clean structural `SheetMetalFlatPatternInput` interface (using only `Vec2` and `PrecisionProfileId` from `@sjcad/kernel` — zero root-barrel coupling!) satisfied structurally by `SheetMetalFlatPattern`, converting it into an `Export2DDocument` (`cut` CCW outer + CW holes/reliefs, `crease` bend lines, `construction` tangent zones + `UP/DOWN <deg> R<r>` callouts) -> deterministic `exportToDxf` / `exportToSvg` (`K-08`).

2. **Analytic Orthographic HLR 2D Multi-View Projections (`packages/interchange/src/2d/hlr-projection.ts`):**
   - Implement `generateMultiViewHlrDrawing(kernel, shapeId, options): MultiViewDrawingResult` (`R8` §3.3 & §4.2.2) consuming `kernel.projectShapeHlr()` (Seam Prep):
     - Standard 6 orthographic (`front`, `back`, `top`, `bottom`, `left`, `right`) + `iso` Z-up view bases (`R8` §4.2.2).
     - Convert isometric `ellipse` edges (subdivided into spans `Δφ <= π/2`) into exact degree-2 rational NURBS (`w1 = cos(Δφ/2)`, tangent-intersection middle pole) for `0.0 mm` mathematical error in `Export2DDocument` DXF (`AC1015`) & SVG.
     - Implement 2D visibility-precedence deduplication (`visibleSharp > visibleOutline > visibleSmooth > hiddenSharp > hiddenOutline > hiddenSmooth` within `dedupToleranceMm = 1e-5 mm`, comparing reversed endpoints, collinear sub-intervals, and 3–5 interior sampled points for split B-splines so back-face hidden edges coincident with front visible edges are suppressed cleanly).
     - Lay out strictly 1:1 mm aligned `third-angle` (ASME Y14.5 default: `top` above `front` with identical U origin, `right` right of `front` with identical V origin) and `first-angle` (ISO 128-30) sheets mapping `visibleSharp`/`visibleOutline` -> `'cut'`, `visibleSmooth` -> `'score'`, `hidden*` + view labels -> `'construction'`.
     - Preserve `D-02` honestly as `DECLARED-GAP` (no fabricated title-block/dimensioning engine).

3. **Standard Machinery Library (`packages/kernel/src/machinery/**`):**
   - Pure-`BRepKernel` nominal-envelope solid generators (zero licensed ISO tolerance text per `OWNER-INPUTS.md` §4; `P-13 = 0` on every generator):
     - `fasteners.ts`: ISO 4017 hex bolt, ISO 4762 SHCS, ISO 4032 hex nut, ISO 7089 plain washer across `M3`–`M24` (reusing `ISO_METRIC_THREADS`, supporting `'cosmetic'` and `'modeled'` threads via `createThreadGrooveShape`).
     - `bearings.ts`: ISO 15 deep-groove ball bearings (`608`, `6000`–`6005`, `6200`–`6206`, `6300`–`6305`, plus custom bore/OD/width override) via revolved cross-section (`simplified_rings` & optional `with_balls`).
     - `structural-profiles.ts`: `l_angle`, `c_channel`, `rect_tube`, and `t_slot` (`2020`, `2040`, `4040` metric aluminum profiles compatible with `MG-5`).

4. **Bridgeport Series I DRO Upgrades & Complete `MachiningSetupPackage` (`packages/interchange/src/3d/{setup-sheet,setup-package}.ts`):**
   - Extend `packages/interchange/src/3d/setup-sheet.ts` in a **100% backward-compatible additive** way (all existing `packages/interchange/tests/3d/setup-sheet.test.ts` & Track C `cad.worker.ts` calls compile and pass unchanged!):
     - Optional tool-grouped pass schedule (`groupingMode?: 'monotone-xy' | 'tool-grouped'`, grouping `Spot -> Pilot/Through Drill -> Tap Drill -> CBore/CSink -> Reamer -> Tap` while preserving monotone `+Y/+X` backlash elimination within each tool pass).
     - Incremental `dxMm`, `dyMm`, `dxIn`, `dyIn` step deltas alongside ABS coordinates on `DroHoleTableEntry` (additive fields).
     - Automatic Bolt-Circle (`PCD`/`BCD`) pattern detection (`>= 3` equal-diameter holes on a shared circle within `<= 1e-3 mm`) emitted as `boltCircles` summary in `ManualKneeMillDroSection` & Markdown table.
     - Bridgeport Series I travel envelope validation (`762 × 305 × 406 mm` / `30 × 12 × 16 in`, emitting an explicit warning when stock or hole span exceeds `305 mm` Y-travel).
     - Fix CNC G/M-code zero-token regex (`A1` §3.1 Item 6): reject CNC `G`-codes AND CNC `M`-codes (`M00`–`M09`, `M19`, `M30`, `M48`, `M49`, `M98`, `M99`, standalone `M3`/`M4`/`M5`/`M6`/`M8`) while explicitly **allowing valid metric thread callouts like `"Tap M6"`, `"M6x1"`, `"M5x0.8"`, `"SHCS M8"`**!
     - Optional perforated investment flask fit advisory (`2.5×4`, `3×5`, `4×6 in` flasks with `~8–10 mm` reference radial wall margin, tagged `reference-default`) in `'casting-pattern'` mode.
   - Create `packages/interchange/src/3d/setup-package.ts` implementing `buildMachiningSetupPackage(kernel, input): MachiningSetupPackage` (`R8` §3.3 & §4.2.3) unifying AP242 STEP + CAx-IF GVP v4.6 (`exportStepWithCaxIf`), auto-harvested `extractHoleDroMetadata()` -> `createManufacturingSetupSheet()`, and optional 1:1 HLR DXF/SVG (`generateMultiViewHlrDrawing` -> `exportToDxf`/`exportToSvg`) with `K-08` byte determinism and `P-13 = 0`.

5. **CI-Safe Vitest Suites & Auto-Ingested `verify` Gates (`packages/kernel/tests/m5-3-*.test.ts` & `packages/interchange/tests/{2d,3d}/m5-3-*.test.ts`):**
   - Emit leading-ID + `[value=<num>]` titles for deterministic `verify` gates **`U-07`** and **`D-01`**:
     - `U-07: sheet-metal flat pattern length vs closed-form BA/BD across 12 bend configs, hems, and MG-1 hopper [value=<maxErrMm>]` (`<= 1e-6 mm`, verifying `isValidShape === true` 3D solid, `MG-1` 4-wall trapezoid hopper + bolt flange + corner reliefs, and `K-08` byte-identical flat-pattern DXF/SVG).
     - `D-01: orthographic HLR 2D projection edge accuracy across 6 ortho + iso views (3rd & 1st angle) [value=<maxErrMm>]` (`<= 1e-4 mm` on `40×30×20 mm` block + `Ø10 mm` through-hole + `R=3 mm` fillets, `0` duplicate coincident hidden edges under visible edges, valid `AC1015` DXF & 1:1 `mm` SVG, `K-08` determinism, `P-13 = 0`).
   - Verify all 4 ISO fastener kinds (`M3`–`M24`), ISO 15 bearings (`608`, `6001`, `6204`, `6305`), and all 4 structural profiles (`L`, `C`, `rect_tube`, `2020`/`4040` T-slot) match analytical bbox & volume (`<= 1e-5` rel) with `isValidShape === true` and `P-13 = 0`.
   - Build complete **`MG-3` Bridgeport Knee-Mill Fixture Plate** (10 tapped/reamed/counterbored holes incl. a 4-hole bolt circle + `"Tap M6"` callout) -> `buildMachiningSetupPackage()` -> verify AP242 STEP + CAx-IF GVP (`<= 1e-6`), tool-grouped + `ABS`/`INC` + BCD DRO sheet (`0` CNC G/M-code tokens, `"Tap M6"` accepted cleanly), and 1:1 HLR DXF/SVG (`P-13 = 0`).

## Non-Goals
- Do not modify `packages/assembly/**`, `packages/app/**`, `packages/kernel/src/index.ts`, `packages/interchange/src/{index,2d/index,3d/index}.ts`, or `packages/kernel/src/{adapter,port,document,features}/**`.
- Do not import `occt-wasm` in `sheet-metal/**`, `machinery/**`, or `packages/interchange/**`.
- Do not implement `D-02` full dimensioned drawings/sections/title blocks (`DECLARED-GAP`), or commit copyrighted ISO tolerance tables.

## Verification Protocol
- Run full headless checks and verify diff isolation:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  git diff --name-only main..HEAD
  ```
- Confirm `boundaries.test.ts` (`5/5`), all existing `@sjcad/kernel` & `@sjcad/interchange` tests (including `packages/interchange/tests/3d/setup-sheet.test.ts`), `P-18` App JS unchanged (`+0 B`, `<= 430,500 B`), and `P-13 = 0` leaks.
- **70% Hard Handoff Ceiling (Clean `B1`/`B2` Checkpoint Valve):** If approaching ~65–70% context before full completion, finish and verify `B1` (`packages/kernel/src/{sheet-metal,machinery}/**` + `packages/kernel/tests/m5-3-*.test.ts` + `npm run verify` green on `feat/wave-5-track-b`), write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-5-track-b.md` (`STATUS: CHECKPOINTED (B1)`), and exit cleanly for a fresh `B2` turn (`packages/interchange/**` HLR, sheet-metal export, setup-sheet/setup-package).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass (`0` errors, `0` warnings, `0` skipped); `m5-3-*.test.ts` passes `U-07` (`<= 1e-6 mm` across 12 bends/hems + `MG-1` 4-wall hopper 3D solid & DXF/SVG), `D-01` (`<= 1e-4 mm` across 6 ortho + `iso` 3rd/1st-angle views with `0` duplicate coincident hidden edges), ISO fasteners/bearings/profiles (`<= 1e-5` rel volume), and `MG-3` `MachiningSetupPackage` (`OR-04` tool-grouped/BCD/`ABS`/`INC` DRO sheet with `0` CNC G/M-code tokens, AP242 + CAx-IF GVP, HLR DXF/SVG, `K-08` determinism, `P-13 = 0`).
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `@sjcad/kernel` and `@sjcad/interchange` stay 100% headless (`boundaries.test.ts` `5/5` PASS, `0` `occt-wasm` imports outside `occt-wasm-kernel.ts`), `packages/app/dist/assets/` JS size changes by `+0 B`, shared root barrels (`packages/kernel/src/index.ts`, `packages/interchange/src/{index,2d/index,3d/index}.ts`) stay untouched, `packages/interchange/tests/3d/setup-sheet.test.ts` passes with zero breaking API changes, and `git diff --name-only main..HEAD` touches exclusively Track B's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Cyclic bend trees, impossible flange legs (`lengthMm <= OSSB`), `6061-T6` tight inside radius (`R_i < 2T` DFM warning), Bridgeport Y-travel overflow (`> 305 mm` warning), injected CNC codes (`G54`, `M03`, `M06` rejected in DRO mode while valid `"Tap M6"` / `"M5x0.8"` callouts pass), and invalid/degenerate HLR `viewDirection` inputs are caught cleanly with structured errors/warnings and `P-13 = 0` leaks.
