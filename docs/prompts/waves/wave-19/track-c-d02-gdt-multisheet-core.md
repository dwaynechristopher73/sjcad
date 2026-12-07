# Wave 19 Phase 19A — Track C (`W19-D02-PHASE2-GDT-MULTISHEET-CORE`, `feat/wave-19-track-c`) — Headless Flagship `D-02` Phase 2: ISO 1101 / ASME Y14.5 GD&T FCFs, Datum Triangles, Multi-Sheet PDF 1.4 (`'SJ Cad 1.8.0'`) & Bridgeport Series I DRO Hole Coordinate Tables (`@sjcad/interchange`)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical IEEE-754 `mm`, `horology` `0.1 µm` / `machining` `1 µm` / `leather` `50 µm` precision floors, strict headless separation)*
- `docs/decisions/031-wave-19-v1-8-architecture.md` *(§1 `P-18 <= 492,000 B` & `+0 B` WASM; Reconciliation #2 updating `FIXED_PDF_PRODUCER = 'SJ Cad 1.8.0'` + `%SJCAD-1.8.0` & `tests/2d/pdf-writer.test.ts:82`; §4.1 exact 4-file `@sjcad/interchange` architecture keeping `technical-drawing-layout.ts` & package barrels 100% untouched!)*
- `docs/research/R22-wave-19-v1-8-scope.md` *(§3.1–§3.2 exact TypeScript contracts `GdtCharacteristicId`, `GdtDatumFeatureSpec`, `GdtFeatureControlFrameSpec`, `GdtVirtualConditionResult`, `DrawingDroHoleTableSpec`, `MultiSheetTechnicalDrawingOptions`, `MultiSheetTechnicalDrawingArtifact`; §4.1 `EQ-INT-012` & `EQ-INT-013` math; §5 Golden Verification Strategy)*
- `docs/analysis/A15-wave-19-p18-and-v1-8-metrology.md` *(§3 Brief `H15-T1` & ALL 4 mandatory `H15-T4` metrology, 1:1 scale, zero-G-code, and LightBurn `CUT` isolation traps!)*
- `docs/prompts/waves/wave-19/WAVE-19-MANIFEST.md` *(Phase 19A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside an isolated worktree `/tmp/sjcad-w19-track-c` branched off post-plan `origin/main`. Runs concurrently with Tracks A and B (`A ∩ B = A ∩ C = B ∩ C = ∅`, 100% independent CI).
- **Branch:** `feat/wave-19-track-c` (`workspace: "share"`).
- **Context Budget:** Target `52–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-c.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/interchange/src/2d/pdf-writer.ts` *(update `FIXED_PDF_PRODUCER = 'SJ Cad 1.8.0'` & header `%SJCAD-1.8.0`; preserve single-page `writeVectorPdf14` 7-obj/8-xref contract 100%; append additive `writeMultiPageVectorPdf14` + `MultiPageVectorPdf14Input` + `Pdf14PageSpec` + extend `Pdf14Metrics` with `pageCount` & `pageMediaBoxesMm`)*
  - `packages/interchange/src/2d/technical-drawing-gdt.ts` *(`[NEW]` — 100% pure-TS `EQ-INT-012`: GD&T schema, strict `RangeError` grammar validator, `computeGdtVirtualCondition` / `computeGdtBonusToleranceMm`, pure-vector ISO 1101 characteristic icons + `Ø`/`Ⓜ`/`Ⓛ` + Datum Triangles `[A][B][C]`, bolt-circle centermarks, Bridgeport DRO Hole Coordinate Table vector renderer & numbered hole balloons strictly on `construction` layers `GDT`/`CENTERMARK`/`HOLE_TABLE`)*
  - `packages/interchange/src/2d/technical-drawing-multisheet.ts` *(`[NEW]` — 100% pure-TS `EQ-INT-013`: `composeMultiSheetTechnicalDrawing` for `auto`/`single`/`multi-sheet`/`tiled-1to1` modes with exact `5.0 mm` corner crosshairs & `K-08` multi-page PDF 1.4)*
  - `packages/interchange/src/2d/technical-drawing-gdt-brep.ts` *(`[NEW]` — thin `BRepKernel` orchestrator `generateMultiSheetTechnicalDrawing` reusing `generateTechnicalDrawing` & `buildBridgeportDroTable`, `P-13 = 0`)*
  - `packages/interchange/tests/2d/pdf-writer.test.ts` *(update `L82` producer expectation `'SJ Cad 1.6.0' -> 'SJ Cad 1.8.0'` AND add multi-page `writeMultiPageVectorPdf14` / `parsePdf14Metrics` & negative-control scale/xref tests)*
  - `packages/interchange/tests/2d/technical-drawing-gdt.test.ts` *(`[NEW]` — 100% pure-TS, zero OCCT, `>= 92%` V8 lines, `>= 65%` local Stryker)*
  - `packages/interchange/tests/2d/technical-drawing-multisheet.test.ts` *(`[NEW]` — 100% pure-TS, zero OCCT, `>= 92%` V8 lines, `>= 65%` local Stryker)*
  - `packages/interchange/tests/2d/technical-drawing-gdt-brep.test.ts` *(`[NEW]` — OCCT B-Rep `MG-3` 4-hole Bridgeport fixture plate & `HG-2` horology mainplate, `P-13 = 0`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-c.md` *(`[NEW]`)*
- **Strictly Forbidden:** `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, **`packages/interchange/src/2d/technical-drawing-layout.ts`** *(protecting `interchange-2d-drawing-layout` `Q-01` shard!)*, `packages/interchange/src/2d/technical-drawing-schema.ts`, `packages/interchange/src/2d/technical-drawing-brep.ts`, `packages/interchange/src/3d/setup-sheet.ts`, `packages/interchange/{stryker.config.json,vitest.stryker.config.ts,package.json}`, `packages/{kernel,leather,horology,assembly,cam,app}/**`, `.github/**`, `scripts/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 031` §4.1, `R22` §3–§5, `A15` §3 (`H15-T4`), and disjoint allowlist above, build SJ Cad's headless **`D-02` Phase 2** engine inside `packages/interchange/src/2d/**` with **zero edits to `technical-drawing-layout.ts` or package barrels**, **zero DOM/Three.js imports**, **zero new npm dependencies**, **`+0 B` WASM**, **`P-13 = 0`**, **updated `'SJ Cad 1.8.0'` PDF 1.4 producer & deterministic multi-page PDF 1.4 (`K-08` `3×` SHA-256)**, **all 4 `H15-T4` metrology, GD&T grammar, zero-G-code Bridgeport DRO, and LightBurn `CUT`-isolation negative-control traps proved**, **`>= 92%` V8 line coverage** & **`>= 65%` local Stryker kill rate** across all new pure-TS modules, **`P-18 <= 492,000 B`**, and pass **`H15-T1` & `H15-T4`**.

## Technical Specification

1. **Multi-Sheet Vector PDF 1.4 & Producer Sync (`packages/interchange/src/2d/pdf-writer.ts` + `packages/interchange/tests/2d/pdf-writer.test.ts` — `EQ-INT-013`):**
   - Update `FIXED_PDF_PRODUCER` (`L17`) from `'SJ Cad 1.6.0'` to **`'SJ Cad 1.8.0'`** and header comment (`L394`) from `%SJCAD-1.6.0` to **`%SJCAD-1.8.0`**. Preserve single-page `writeVectorPdf14(...)`'s exact `7`-object / `8`-xref structure, LF-only encoding, and `K-08` determinism 100%.
   - Append exported **`writeMultiPageVectorPdf14(input: MultiPageVectorPdf14Input): Uint8Array`**:
     - Rejects empty `pages` array or invalid page dimensions/strokes/fonts with `RangeError`.
     - Emits deterministic 1-based objects: `1` `/Catalog`, `2` `/Pages /Kids [5 0 R ... (3+2N) 0 R] /Count N`, `3` `/Font /F1` (`/Helvetica`), `4` `/Font /F2` (`/Helvetica-Bold`), for page $p \in \{1..N\}$: `3 + 2p` `/Page` (per-page exact `/MediaBox` `72 / 25.4`), `4 + 2p` content stream, and `5 + 2N` `/Info` (`FIXED_PDF_DATE`, `'SJ Cad 1.8.0'`), with `6 + 2N` exact 10-digit `xref` entries, LF-only (`\n`, zero `\r`), and deterministic 32-hex `/ID`.
   - Extend `Pdf14Metrics` in `parsePdf14Metrics` with **`pageCount: number`** (parsed from `/Pages` `/Count`) and **`pageMediaBoxesMm: readonly { readonly widthMm: number; readonly heightMm: number }[]`** (parsed across all `/Page` `/MediaBox` arrays; `pageCount === 1` and `pageMediaBoxesMm.length === 1` for single-page PDFs).
   - Update `packages/interchange/tests/2d/pdf-writer.test.ts:82` to `'SJ Cad 1.8.0'`, AND add comprehensive multi-page `writeMultiPageVectorPdf14` tests (`2`-page & `3`-page mixed ISO/ANSI sheets, `xrefEntryCount === 6 + 2 * N`, per-page `/MediaBox <= 1e-9 mm`, `K-08` `3×` SHA-256 parity, and negative-control traps proving scale drift `> 1e-4 mm` or broken multi-page `xref` FAILS loudly!).

2. **ISO 1101 / ASME Y14.5 GD&T, Centermarks & Bridgeport DRO Hole Table Engine (`packages/interchange/src/2d/technical-drawing-gdt.ts` — `[NEW]`, `100%` Pure-TS, `EQ-INT-012`):**
   - Implement exact types from `R22` §3.2 (`GdtCharacteristicId`, `GdtMaterialModifier`, `GdtDatumRef`, `GdtDatumFeatureSpec`, `GdtFeatureControlFrameSpec`, `GdtVirtualConditionResult`, `DrawingDroHoleTableSpec`).
   - Export strict validator **`validateGdtFeatureControlFrame`** & **`validateGdtDatumFeature`** throwing `RangeError` on: datum letter outside `/^[A-HJ-NP-RT-Z]$/` (rejecting `I`/`O`/`Q`), duplicate datum letters or `> 3` datums in one FCF, `flatness` with `>= 1` datum or `diameterZone === true` or `modifier !== 'RFS'`, orientation/location/runout with `0` datums or undefined datum reference, runout (`circular-runout`/`total-runout`) with `MMC`/`LMC`, or `toleranceMm <= 0` / non-finite.
   - Export **`computeGdtVirtualCondition(frame)`** and **`computeGdtBonusToleranceMm(frame)`** implementing exact `EQ-INT-012` internal-hole & external-shaft MMC/LMC/RFS virtual condition and bonus math (`<= 1e-12 mm`).
   - Emit **pure-vector `Curve2D` stroke geometry** (zero external symbol fonts -> 3-OS `E-02` parity!) for all 7 characteristic icons (`flatness`, `perpendicularity`, `parallelism`, `concentricity`, `position`, `circular-runout`, `total-runout`), `Ø` & circled `Ⓜ`/`Ⓛ`, filled equilateral Datum Feature Triangles (`base = 3.2 mm, height = 3.2 * Math.sqrt(3) / 2`), FCF boxes, bolt-circle PCD pitch circles + concentric centermarks, numbered hole-tag balloons (`H1, H2, ...`), and **Bridgeport Series I DRO Hole Coordinate Table** (reusing `DroHoleTableEntry`, `DroBoltCircleSummary`, `BRIDGEPORT_SERIES_I_TRAVEL_MM`, and `findForbiddenCncCodeTokens` from `../3d/setup-sheet.js`).
   - Place **100%** of GD&T, Datum, centermark, hole-tag, and DRO table vectors strictly on `operation: 'construction'` layers (`GDT`, `CENTERMARK`, `HOLE_TABLE`) — **zero** vectors on `cut` or `VISIBLE` layers! Format precision cleanly for `horology` (`0.1 µm`), `machining` (`1 µm`), and `leather` (`0.05 mm`) across `mm`/`µm`/`in` (`25.4` exact).

3. **Multi-Sheet Technical Drawing Composer (`packages/interchange/src/2d/technical-drawing-multisheet.ts` — `[NEW]`, `100%` Pure-TS, `EQ-INT-013`):**
   - Export **`composeMultiSheetTechnicalDrawing(primary, options)`**:
     - `'single'`: overlays GD&T FCFs, Datum Triangles, centermarks, and hole tags onto Sheet 1 (`1`-page PDF).
     - `'auto'` / `'multi-sheet'`: Sheet 1 carries orthographic/section/detail views + ISO 129-1 dims + GD&T FCFs + Datum Triangles + hole tags (`SHEET 1 OF 2`); Sheet 2 carries the full **Bridgeport Series I DRO Hole Coordinate Table** (`(ID, X, Y, Ø, Depth, Callout)` in active display unit + mm/in parity, `762 × 305 × 406 mm` travel status, bolt-circle PCD summary, `forbiddenCncTokenCount === 0`) + full `A-07` BOM/Revision Schedule (`SHEET 2 OF 2`).
     - `'tiled-1to1'`: tiles parts/patterns exceeding sheet printable bounds with configurable `tileOverlapMm` (default `10.0 mm`) across $N_x \times N_y$ 1:1 sheets with exact `5.0 mm` registration crosshairs at shared tile corners (`<= 1e-9 mm` theoretical alignment) + sheet-index grid.
   - Emits deterministic `K-08` multi-page PDF 1.4 (`writeMultiPageVectorPdf14`) + per-sheet `Export2DDocument`, SVG, and DXF.

4. **Thin B-Rep Multi-Sheet Orchestrator (`packages/interchange/src/2d/technical-drawing-gdt-brep.ts` — `[NEW]`):**
   - Export **`generateMultiSheetTechnicalDrawing(kernel, shapeId, options)`**: calls `generateTechnicalDrawing(...)` (reusing `D-02` Phase 1), inspects `getFaceDescriptors` + `getFaceSurfaceData` inside `try/finally` (`P-13 = 0`) to auto-extract cylindrical hole axes/diameters/depths -> feeds `buildBridgeportDroTable(...)` (`setup-sheet.ts:572` reuse returning `ManualKneeMillDroSection`!), auto-proposes primary/secondary/tertiary planar Datums `[A][B][C]` and default GD&T FCFs, and delegates to `composeMultiSheetTechnicalDrawing`.

5. **Split Pure-TS vs OCCT B-Rep Metrology Suites (`packages/interchange/tests/2d/`):**
   - **`technical-drawing-gdt.test.ts` *(`[NEW]`, 100% pure-TS — ZERO OCCT imports!)*:** `>= 92%` V8 lines & `>= 65%` local Stryker; tests `EQ-INT-012` virtual condition & bonus (`H7` hole `9.950 mm` / `0.060 mm` & `g6` shaft `10.045 mm` `<= 1e-12 mm`), all negative-control GD&T grammar `RangeError` traps (`flatness` w/ datum, orientation/position w/ 0 datums, runout w/ `MMC`/`LMC`, forbidden letters `I`/`O`/`Q`, duplicate datums, `<= 0` tol), horology `0.1 µm` / machining `1 µm` / leather `50 µm` formatting across `mm`/`µm`/`in`, bolt-circle centermarks `<= 1e-4 mm`, and **LightBurn `CUT`/`VISIBLE` layer-isolation trap (`0` GD&T/centermark/hole-table contours on `cut` or `VISIBLE`)**.
   - **`technical-drawing-multisheet.test.ts` *(`[NEW]`, 100% pure-TS — ZERO OCCT imports!)*:** `>= 92%` V8 lines & `>= 65%` local Stryker; tests 2-sheet ISO-A3 (`420 × 297 mm`) & 3-sheet `'tiled-1to1'` ISO-A4 packs via independent `parsePdf14Metrics` (`pageCount`, `pageMediaBoxesMm <= 1e-9 mm`, `xrefValid`, `producer === 'SJ Cad 1.8.0'`, `K-08` `3×` SHA-256), Bridgeport DRO `25.4` parity, `762 × 305 × 406 mm` travel warning trigger, and **zero-G-code negative control (`findForbiddenCncCodeTokens === []`)**.
   - **`technical-drawing-gdt-brep.test.ts` *(`[NEW]`, OCCT B-Rep — intentionally NOT pure-TS)*:**
     - **Fixture 1 (`MG-3` Bridgeport Fixture Plate, `machining` `1e-3 mm`):** `120 × 80 × 15 mm` plate with 4-hole bolt circle (`PCD = 40 mm`, `Ø6.0 mm` thru) -> auto-extracts 4 DRO holes (`<= 1e-5 mm` center parity), detects 1 bolt circle (`PCD = 40.000 mm`), emits 2-sheet PDF (`pageCount === 2`, `'SJ Cad 1.8.0'`, `0` G-codes, `0` `cut` leak), `P-13 = 0`.
     - **Fixture 2 (`HG-2` Horology Mainplate, `horology` `1e-4 mm`):** `Ø30 mm` plate w/ `Ø1.200 mm` jewel bore, concentricity `◎ Ø0.002 | A` FCF, `0.1 µm` precision, `P-13 = 0`.

## Non-Goals
- Do not edit `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/interchange/src/2d/technical-drawing-layout.ts`, `packages/interchange/stryker.config.json`, `packages/interchange/vitest.stryker.config.ts`, `packages/app/**`, `docs/manual/**`, `wasm/**`, or Coordinator-Only docs (Phase 19B Track D owns all barrel/Stryker/UI/manual integration!).
- Do not add any npm dependency or import DOM/Three.js inside `@sjcad/interchange`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/interchange/tests/2d/pdf-writer.test.ts packages/interchange/tests/2d/technical-drawing-gdt.test.ts packages/interchange/tests/2d/technical-drawing-multisheet.test.ts packages/interchange/tests/2d/technical-drawing-gdt-brep.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only origin/main..HEAD
```
*(Plus local Stryker verification targeting `technical-drawing-gdt.ts`, `technical-drawing-multisheet.ts`, and `pdf-writer.ts` against the pure-TS suites confirming `>= 65%` kill rate & `0` `RuntimeError`s!)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-c.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H15` `H15-T1`, `H15-T4` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** All 4 interchange suites (`pdf-writer.test.ts`, `technical-drawing-gdt.test.ts`, `technical-drawing-multisheet.test.ts`, `technical-drawing-gdt-brep.test.ts`), `boundaries.test.ts` (`5/5`), `npm run verify`, and `npm run test:coverage` pass; `technical-drawing-gdt.ts`, `technical-drawing-multisheet.ts`, and updated `pdf-writer.ts` achieve `>= 92%` V8 lines & `>= 65%` local Stryker (`0` `RuntimeError`s); multi-sheet PDF verifies `/Count N`, `/MediaBox <= 1e-4 mm`, `xrefValid`, `'SJ Cad 1.8.0'` producer, `K-08` `3×` SHA-256 parity, and `P-13 = 0`; `node scripts/check-bundle-size.mjs` reports **`<= 492,000 B`** (`3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,800 B`); certified by **both `@jay` and `@hamilton` (`H15-T1`, `H15-T4`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` stays strictly inside Track C's allowlist (`A ∩ C = B ∩ C = ∅`), `packages/interchange/src/2d/technical-drawing-layout.ts`, `packages/interchange/src/2d/index.ts`, `packages/interchange/src/index.ts`, `stryker.config.json`, and `vitest.stryker.config.ts` have zero diffs, `0` npm deps were added, `0` DOM/Three.js imports exist, and `technical-drawing-gdt.test.ts` & `technical-drawing-multisheet.test.ts` contain `0` OCCT-WASM imports.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Automated negative-control tests prove ALL 4 `H15-T4` traps fail loudly: (1) PDF scale drift `> 1e-4 mm` / broken multi-page `xref`, (2) invalid GD&T grammar (`flatness` w/ datum, runout w/ `MMC`/`LMC`, orientation/position w/ 0 datums, forbidden `I`/`O`/`Q`), (3) zero CNC G/M-code tokens on Bridgeport DRO tables + `762 × 305 × 406 mm` travel warning, and (4) `0` GD&T/centermark/hole-table vectors leaking onto LightBurn `cut`/`VISIBLE` layers, with `getActiveShapeCount() === 0` on every B-Rep error path.
