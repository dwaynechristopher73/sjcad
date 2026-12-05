# Wave 17 Phase 17A — Track C (`W17-D02-DRAWINGS-CORE`, `feat/wave-17-track-c`) — Headless Flagship Dimensioned 2D Technical Drawings (`D-02` / `G-08`) + Zero-Dep 1:1 True-Scale PDF 1.4 Engine (`@sjcad/interchange`)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical IEEE-754 `mm` Z-up, `horology`/`machining`/`leather` precision floors, strict headless separation)*
- `docs/decisions/029-wave-17-v1-6-architecture.md` *(§1 `P-18 <= 490,500 B` cap & `+0 B` WASM; §4.1 exact 4-file `@sjcad/interchange` architecture, zero `@sjcad/assembly` coupling, split pure-TS vs OCCT B-Rep test structure so Phase 17B's `packages/interchange/vitest.stryker.config.ts` stays 100% OCCT-free!)*
- `docs/research/R20-wave-17-v1-6-scope.md` *(§3.3 exact TypeScript data contracts `DrawingSheetFormatId`, `ISO_5455_SCALES`, `SectionViewSpec`, `DetailViewSpec`, `DrawingDimensionSpec`, `DrawingTitleBlockSpec`, `DrawingBomRow`, `TechnicalDrawingOptions`, `TechnicalDrawingArtifact`; §4.1–§4.2 exact `EQ-INT-010` & `EQ-INT-011` algorithms)*
- `docs/analysis/A13-wave-17-p18-headroom-and-v1-6-metrology.md` *(§3.1 Six Non-Negotiable Physical Conversion & Metrology Rules for `D-02`; §4 Brief `H13-T1`, `H13-T4`)*
- `docs/prompts/waves/wave-17/WAVE-17-MANIFEST.md` *(Phase 17A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisites:** Wave 17 plan (`docs/plan-wave-17`) merged onto `main` (`Stage 0 NOT REQUIRED` per `A13` §1). Runs in parallel with Tracks A and B (`A ∩ B = A ∩ C = B ∩ C = ∅`, 100% independent CI).
- **Branch & Worktree:** `feat/wave-17-track-c` (branched off post-plan `main`, `workspace: "share"`).
- **Context Budget:** Target `52–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-c.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths; ZERO existing files modified!):**
  - `packages/interchange/src/2d/technical-drawing-schema.ts` *(new — 100% pure-TS schema, sheet formats, ISO 5455 scales, dimension/section/detail/title-block/BOM IR & validators)*
  - `packages/interchange/src/2d/technical-drawing-layout.ts` *(new — 100% pure-TS `EQ-INT-010` auto-scale, border/ISO 128-30 cone, 45° scanline section hatching, analytical detail clipping w/ 1:1 true dims, collision-free ISO 129-1 lane packing, SVG/DXF sheet composer)*
  - `packages/interchange/src/2d/pdf-writer.ts` *(new — 100% pure-TS `EQ-INT-011` zero-dep 1:1 PDF 1.4 `72/25.4` pt/mm writer + `parsePdf14Metrics` read-back parser, `K-08` deterministic)*
  - `packages/interchange/src/2d/technical-drawing-brep.ts` *(new — thin `BRepKernel` orchestrator using `projectShapeHlr` & `splitShapeWithPlane`, `P-13 = 0`)*
  - `packages/interchange/tests/2d/pdf-writer.test.ts` *(new — 100% pure-TS, zero OCCT imports, `>= 95%` V8 lines, `>= 65%` Stryker)*
  - `packages/interchange/tests/2d/technical-drawing-pure.test.ts` *(new — 100% pure-TS, zero OCCT imports, `>= 92%` V8 lines, `>= 65%` Stryker)*
  - `packages/interchange/tests/2d/technical-drawing-brep.test.ts` *(new — OCCT B-Rep `D-02 ` verify prefix w/ `[value=<err>]`, `horology`/`machining`/`leather`, `K-08` `3×` SHA-256, `auditDxf` `0` errors, `P-13 = 0`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-c.md`
- **Strictly Forbidden:** `packages/interchange/src/{index.ts,2d/index.ts,2d/hlr-projection.ts,2d/export-2d-ir.ts,2d/svg-exporter.ts,2d/dxf-exporter.ts}`, `packages/interchange/{stryker.config.json,vitest.stryker.config.ts,package.json}`, `packages/{kernel,leather,horology,assembly,cam,app}/**`, `.github/**`, `scripts/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 029` §4.1, `R20` §3.3/§4, `A13` §3.1/§4, and disjoint allowlist above, build SJ Cad's headless **`D-02` (`G-08`) Full Dimensioned 2D Technical Drawings & Zero-Dep 1:1 PDF 1.4 Engine** inside `@sjcad/interchange` with **zero DOM/Three.js imports**, **zero `@sjcad/assembly` imports**, **zero new npm dependencies**, **`+0 B` WASM**, **`P-13 = 0`**, **`K-08` 100% byte-deterministic PDF 1.4 / SVG / DXF**, **`>= 92%` V8 line coverage** & **`>= 65%` local Stryker kill rate** across the 3 pure-TS modules, **`P-18 <= 490,500 B`**, and pass **`H13-T1` & `H13-T4`**.

## Technical Specification

1. **Pure-TS Drawing Schema (`packages/interchange/src/2d/technical-drawing-schema.ts` — `100%` Pure-TS):**
   - Implement exact types, constants, and validators from `R20` §3.3.2: `DrawingSheetFormatId` (`'ISO-A4' | 'ISO-A3' | 'ANSI-A' | 'ANSI-B'`), `DrawingSheetOrientation`, `DrawingDisplayUnit` (`'mm' | 'um' | 'in'`), `DrawingSheetDimensionsMm` (`resolveDrawingSheetDimensions`), `ISO_5455_SCALES` (`[10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01]`), `SectionViewSpec`, `DetailViewSpec`, `DrawingDimensionKind`, `DrawingDimensionSpec`, `DrawingTitleBlockSpec` (defaulting `dateIso` to `'UNRELEASED'`, NEVER `Date.now()`!), `DrawingRevisionRow`, plain `DrawingBomRow` (zero `@sjcad/assembly` coupling!), `TechnicalDrawingOptions`, `TechnicalDrawingArtifact`, and `validateTechnicalDrawingOptions` throwing `RangeError` on non-finite/non-positive dimensions, invalid scale, invalid clip radius, or zero-length section normal.

2. **Pure-TS Sheet Layout, Hatching, Detail Clipping & Dimension Packing (`packages/interchange/src/2d/technical-drawing-layout.ts` — `100%` Pure-TS, `EQ-INT-010`):**
   - Export **`resolveAutoDrawingScale`** (`s* = max{ s ∈ ISO_5455_SCALES | s <= 0.88 * min(W_use / W_raw, H_use / H_raw) }`), **`generateSectionHatchLines`** (exact ISO 128-50 `45°` even-odd scanline hatching across outer + inner hole polygon loops; `0` hatch segments extending `> 1e-4 mm` outside cut material!), **`clipCurvesToDetailCircle`** (exact quadratic line-circle & radical-axis arc-circle clipping `<= 1e-12 mm` plus chord-subdivided B-spline clipping; maps geometry by `p' = detailCenter + S * (p - centerModelMm)` while **strictly displaying true 1:1 model dimensions** — NEVER `S`-multiplied!), **`packDimensionLanes`** (greedy innermost-to-outermost interval-lane packing per `(viewId, side)`, `d_k = 8.0 + k * 7.0 mm`, guaranteeing `0` overlapping dimension lines or colliding labels), and **`composeTechnicalDrawingSheet`**.
   - Format dimension values in `'mm'`, `'um'`, or `'in'` (`25.4` exact, `horology 4 dp` [`0.0001 mm` / `0.1 µm`], `machining 3 dp`, `leather 2 dp`), preserving ISO 286 tolerance text (`H7`/`g6`).
   - Render ISO 5457/ASME Y14.1 sheet borders, ISO 128-30 first/third-angle cone symbol, title block, revision table, and `A-07` BOM table as deterministic 1:1 sheet-mm vector primitives.
   - Emit:
     - `Export2DDocument` & 1:1 `SVG` (`width="<W>mm" height="<H>mm" viewBox="0 0 <W> <H>"`, `<= 1e-4 mm` bounds error), and
     - 1:1 `AC1015` `DXF` (`$INSUNITS = 4`, `auditDxf` `0` errors) **strictly isolating `DIMENSION`, `HATCH`, `TITLEBLOCK`, `BOM`, and `HIDDEN` off `CUT`/`VISIBLE` layers** (`0` duplicate laser cut vectors!).

3. **Pure-TS Zero-Dep 1:1 Vector PDF 1.4 Writer & Read-Back Parser (`packages/interchange/src/2d/pdf-writer.ts` — `100%` Pure-TS, `EQ-INT-011`, `0` npm Deps):**
   - Export exact **`PDF_PT_PER_MM = 72 / 25.4`** (`2.8346456692913384`), **`mmToPdfPt`**, **`arcToCubicBeziers`** (`<= 30°` sub-arcs, `k(δ) = (4/3) tan(δ/4)`, radial error `<= 3.5e-7 * R`), **`writeVectorPdf14`**, and **`parsePdf14Metrics`**.
   - `writeVectorPdf14`: strictly LF-only (`\n`), exact `/MediaBox [0 0 W_pt H_pt]`, built-in Type1 `/Helvetica` & `/Helvetica-Bold`, exact line widths, dash patterns, filled arrowheads, `normalizeZero` (zero `-0.0000`), fixed deterministic `/CreationDate (D:20260101000000Z)` / `/ModDate (D:20260101000000Z)` / `/Producer (SJ Cad 1.6.0)` / deterministic trailer `/ID` (zero `Date.now()`/`Math.random()`), and exact 10-digit byte-counted `xref` offsets -> **`100%` `K-08` byte-identical across 3 runs & 3 OSes**!
   - `parsePdf14Metrics`: independent read-back parser verifying `%PDF-1.4` header, exact `MediaBox` width/height in `mm`, byte-accurate `xref` table offsets (matching actual `N 0 obj` byte positions!), and vector `m`/`l`/`c` bounding box in `mm` (`<= 1e-4 mm` round-trip check).

4. **Thin B-Rep Orchestrator (`packages/interchange/src/2d/technical-drawing-brep.ts`):**
   - Export **`generateTechnicalDrawing(kernel, shapeId, options)`**:
     - Reuses existing `kernel.projectShapeHlr` + `./hlr-projection.js` helpers (`getStandardViewBasis`, `hlrCurveToExportCurve2D`, `deduplicateHlrEdges` / `generateMultiViewHlrDrawing`) for orthographic views (`front`/`top`/`right`/`iso`).
     - When `options.sectionView` is specified: invokes `kernel.splitShapeWithPlane(shapeId, planeOriginMm, planeNormal)` inside `kernel.checkpoint()` / `kernel.releaseSince(mark)` (`P-13 = 0` on both valid and error paths!), selects kept half-space solid(s), projects via `kernel.projectShapeHlr`, and extracts exact coplanar cut-face outer + hole polygon loops via `getFaceSurfaceData` / `getFaceDescriptors` for `generateSectionHatchLines`.
     - Auto-extracts overall planar bounding dimensions & cylindrical hole/boss `Ø` callouts from HLR curves + face descriptors when `autoDimensions !== false`.
     - Delegates composition to `composeTechnicalDrawingSheet` and PDF generation to `writeVectorPdf14`, returning `TechnicalDrawingArtifact`.

5. **Split Pure-TS vs OCCT B-Rep Test Suites (`packages/interchange/tests/2d/`):**
   - **`pdf-writer.test.ts` *(100% pure-TS — ZERO OCCT imports!)*:** `>= 95%` V8 lines & `>= 65%` local Stryker; verifies ISO-A4/A3/ANSI-A/B `/MediaBox` `<= 1e-9 mm`, `100.000 mm` calibration gauge box `<= 1e-4 mm` via `parsePdf14Metrics`, `xref` exact byte offsets, cubic Bézier arc radial error `<= 1e-6 * R`, `K-08` `3×` byte-identical SHA-256, and `RangeError` negative controls.
   - **`technical-drawing-pure.test.ts` *(100% pure-TS — ZERO OCCT imports!)*:** `>= 92%` V8 lines & `>= 65%` local Stryker; verifies ISO 5455 auto-scale, `generateSectionHatchLines` (`0` hatch bleed outside concave + hole polygon), `clipCurvesToDetailCircle` (`<= 1e-12 mm` boundary clip + **explicit negative-control trap proving Detail `B (2:1)` & `B (5:1)` report true 1:1 model dimensions, NEVER `S`-scaled!**), `packDimensionLanes` (`0` overlapping lanes), `mm`/`µm`/`in` `0.000 µm` formatting parity incl. `0.1 µm` horology ISO 286 `H7`, non-cut layer isolation in SVG/DXF (`0` annotation vectors on `CUT`/`VISIBLE`), and `A-07` BOM table row totals.
   - **`technical-drawing-brep.test.ts` *(OCCT B-Rep integration — intentionally NOT pure-TS)*:** Test titles prefixed with **`D-02 `** emitting `[value=<maxPosErrMm>]` (so `run-benchmarks.mjs` ingests `D-02` automatically once Phase 17B promotes it!); tests analytical `100 × 60 × 40 mm` machined block w/ `Ø20 mm` through-bore & `R5 mm` fillet across `horology`/`machining`/`leather` profiles -> verifies orthographic bounds `<= 1e-4 mm`, planar `Section A-A` through bore produces 2-region 45° hatch excluding the `Ø20 mm` cavity (`0` hatch lines crossing the bore!), `Detail B (2:1)` clips cleanly & reports true 1:1 dims, auto-dimensions emit `100`, `60`, `40`, `Ø20`, `A-07` BOM rows match exact counts/masses (`<= 1e-6` rel), `K-08` `3×` byte-identical SVG/DXF/PDF, `auditDxf` `0` errors, and `getActiveShapeCount() === 0` (`P-13 = 0`) on valid AND throwing error paths!

## Non-Goals
- Do not edit `packages/interchange/src/{index.ts,2d/index.ts}`, `packages/interchange/stryker.config.json`, `packages/interchange/vitest.stryker.config.ts`, `metric-registry.ts`, `packages/app/**`, `docs/manual/**`, `wasm/**`, or Coordinator-Only docs (Phase 17B Track D owns all barrel/Stryker/registry/UI/manual integration!).
- Do not add any npm dependency or import `@sjcad/assembly`, DOM, or Three.js inside `@sjcad/interchange`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npx vitest run packages/interchange/tests/2d/pdf-writer.test.ts packages/interchange/tests/2d/technical-drawing-pure.test.ts packages/interchange/tests/2d/technical-drawing-brep.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
*(Plus local Stryker verification targeting the 3 new pure-TS modules against `pdf-writer.test.ts` + `technical-drawing-pure.test.ts` confirming `>= 65%` kill rate & `0` `RuntimeError`s!)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-c.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H13` `H13-T1`, `H13-T4` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** All 3 new test suites (`pdf-writer.test.ts`, `technical-drawing-pure.test.ts`, `technical-drawing-brep.test.ts`), `boundaries.test.ts` (`5/5`), `npm run verify`, and `npm run test:coverage` pass; new headless modules achieve `>= 92%` V8 lines (`pdf-writer.ts >= 95%`) and `>= 65%` local Stryker kill rate (`0` `RuntimeError`s); `parsePdf14Metrics` proves `72/25.4` 1:1 scale `<= 1e-4 mm` & valid `xref` offsets; `K-08` `3×` byte-identical SHA-256 passes for PDF/SVG/DXF; `auditDxf` reports `0` errors; `P-13 = 0`; `node scripts/check-bundle-size.mjs` clears **`<= 490,500 B`** (`3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,800 B`); certified by **both `@jay` and `@hamilton` (`H13-T1`, `H13-T4`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` contains strictly Track C's 7 new files + session report (`A ∩ C = B ∩ C = ∅`), `0` existing files were touched, `0` npm deps were added, `0` DOM/Three.js/`@sjcad/assembly` imports exist, and `pdf-writer.test.ts` & `technical-drawing-pure.test.ts` contain `0` OCCT-WASM imports.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Automated negative-control tests prove (a) `Detail B (2:1)` and `(5:1)` display true **1:1 model dimensions** (never `S`-multiplied!); (b) `Section A-A` through a `Ø20 mm` bore emits `0` hatch segments inside the bore cavity or `> 1e-4 mm` outside cut material; (c) Drawing `SVG`/`DXF` strictly isolate `DIMENSION`/`HATCH`/`TITLEBLOCK`/`BOM` off `CUT`/`VISIBLE` layers; and (d) invalid inputs (`radius <= 0`, `scale <= 0`, zero section normal, missing solid) throw structured `RangeError` with `getActiveShapeCount() === 0`.
