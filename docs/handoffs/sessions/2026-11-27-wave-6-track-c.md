# Session Handoff Report — `2026-11-27-wave-6-track-c`

- **Slice ID & Branch:** `W6-UI` (`feat/wave-6-track-c`, branched from `main` `b81ef19`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~56%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** `aaf8023` *(implementation `584dff8` + golden approval `f1a36d6` + `09-01` parity fix `aa0631e` + updated golden `aaf8023`; report & handoff commit follows)*
- **North Star Alignment Check:** `PASS` (`docs/architecture/NORTH-STAR.md` 100% untouched; canonical `mm`, off-thread Web Worker, strict 6-package headless separation, `P-18` intact)

## 1. Completed Deliverables
- **`packages/app/src/ui/panel-helpers.ts`** *(new)*: Reusable lean DOM drawer helpers (`createDrawerHeader`, `createSelectField`, `createNumberField`, `createTabStrip`, `formatByteCount`) with zero `@sjcad/*` runtime imports.
- **`packages/app/src/worker/protocol.ts`**, **`packages/app/src/worker/cad-client.ts`**, **`packages/app/src/worker/cad.worker.ts`**:
  - Added strictly additive typed RPCs (`SOLVE_ASSEMBLY_MATES`, `RUN_ASSEMBLY_INTERFERENCE`, `BUILD_SHEET_METAL_PREVIEW`, `CLEAR_SHEET_METAL_PREVIEW`, `EXPORT_SHEET_METAL_FLAT`, `GENERATE_HLR_PREVIEW`, `EXPORT_HLR_OR_SETUP_PACKAGE`) consuming exclusively already-merged `main` Wave 5 `M5.2` + `M5.3` APIs (`0` `@sjcad/horology` imports).
  - Composed `machining-setup-package` directly in `cad.worker.ts` from already-imported `exportStep`, `createManufacturingSetupSheet`, `extractHoleDroMetadata`, `renderSetupSheetMarkdown`, `serializeSetupSheetJson`, and `generateMultiViewHlrDrawing` (avoiding `cax-if-postprocessor.ts` pull-in for `P-18` savings), emitting `MANUAL-DRO-ZERO` with `0` CNC G-code tokens.
  - Managed active sheet-metal `ShapeId` lifecycle and temporary HLR STEP import shapes with `try/finally` + `disposeActiveSheetMetal()` on rebuild/clear/`INIT`/`DISPOSE` (`P-13 = 0`).
  - Adjusted `gearbox-subassembly` bearing Z-seating (`brg-in` `tz = 21`, `brg-out` `tz = 19`) so the default gearbox is cleanly tangent (`0` clashes) prior to `seedDemoClash`; `voron-3level-mini` remains 100% untouched.
- **`packages/app/src/ui/machinery-panel.ts`** *(new)*, **`packages/app/src/ui/ribbon.ts`**, **`packages/app/src/main.ts`**, **`packages/app/src/styles.css`**:
  - Hidden-by-default 3-tab `MachineryPanel` (`Mates & Clash (M5.2)`, `Sheet Metal (M5.3)`, `HLR 2D Drawing (M5.3)`) exposing SE(3) mate solve + suppress/quick-add + IIS conflict readout, exact B-Rep interference + `Seed Clash Demo` + viewport amber highlight, parametric sheet-metal (`L-Bracket 90°`, `U-Channel`, `MG-1 4-Wall Hopper`) live 3D solid + inline 1:1 flat-pattern SVG + bend table + DFM warnings + `Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5` badge + Flat SVG/DXF export, and analytic 3rd/1st-angle orthographic HLR 1:1 SVG preview + HLR DXF/SVG + Bridgeport DRO Setup Package export.
  - Left **`packages/app/src/ui/assembly-panel.ts` 100% untouched** and preserved `assemblyGroup` as `:last-child` in `ribbon-panel-inspect` while placing `open-machinery-panel-btn` in vertical overflow `.ribbon-group-machinery-overflow`, guaranteeing `0.0000%` (`0 px`) drift on `09-01.png`.
- **Tests & Layer 2 Artifacts:**
  - `packages/app/tests/w6-ui.test.ts` *(new, `5/5` PASS)* and exhaustive switch update in `packages/app/tests/worker-protocol.test.ts` (`5/5` PASS); `m4-studio-and-heatmap.test.ts` untouched (`8/8` PASS, 6-package Single-Side Worker Import Guard `0` violations).
  - `packages/app/e2e/w6-ui.spec.ts` *(new, `2/2` PASS covering all 3 tabs, all edge/diagnostic traps, downloads, `0` G-code tokens, and `E-05` `0` console/page/WebGL errors)*.
  - `docs/handson/scripts/10-w6-mates-sheet-metal-hlr.md`, `packages/app/handson/scripts/10-w6-mates-sheet-metal-hlr.handson.ts`, `docs/handson/goldens/10-w6-mates-sheet-metal-hlr/10-0{1,2,3,4}.png`, and `docs/handson/reports/2026-11-27-wave-6-track-c-aaf8023.md`.

## 2. Verification Gate Results (`@verifier` / ADR 009 & ADR 013 3-Layer Gate)
- **Layer 1 (`npm run verify` + `node scripts/check-bundle-size.mjs`):**
  - `npm run typecheck`: `PASS` (`7/7` workspaces, `0` errors)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings across all `7` workspaces)
  - `npm run test:unit`: `PASS` — **`108/108` files, `596/596` tests PASS** (`0` failed, `0` skipped): `@sjcad/kernel` `51/51` (`287/287`, `boundaries.test.ts` `5/5`), `@sjcad/interchange` `18/18` (`55/55`), `@sjcad/leather` `13/13` (`48/48`), `@sjcad/horology` `4/4` (`14/14`), `@sjcad/assembly` `7/7` (`27/27`), `@sjcad/cam` `1/1` (`3/3`), `@sjcad/app` `14/14` (`162/162`)
  - `npm run build`: `PASS`
  - `node scripts/check-bundle-size.mjs` (`P-18` Static Brotli `q=11`): `PASS` — strictly **`3`** `.js` assets:
    - `cad.worker-BuKu7Zxo.js`: `223,989 B` (`raw=973,709 B`)
    - `index-f-nUkOxk.js`: `209,921 B` (`raw=980,979 B`)
    - `occt-wasm-CDrcLAa-.js`: `22,950 B` (`raw=71,526 B`)
    - **App JS Total:** **`456,860 B`** (`<= 458,000 B` Wave 6 hard cap; `43,140 B` below immutable `500,000 B` limit)
    - **Kernel WASM Total:** **`4,620,162 B`** (`<= 5,000,000 B`, `0` rebuild)
  - `npm run test:e2e`: `PASS` — **`24/24` tests PASS** (`1.5m`, including `E-01` offline COOP/COEP, `E-03` 50 killed-tab crash recovery, `E-05` `0` console/page/WebGL errors, and `w6-ui.spec.ts` `2/2`)
  - WASM Handle Leak Check (`P-13 = 0`) & Main-Thread Long Tasks (`P-17 = 0`): `PASS`
- **Layer 2 (ADR 013 §6 Hands-On Visual QA on `desktop`):**
  - Negative control (`npm run test:handson:prove-failure -- --script=10 --fast`): **`4/4 PROVED_FAIL`** (`10-01` `4.9112%`, `10-02` `4.9186%`, `10-03` `3.3757%`, `10-04` `3.3757%`)
  - Full regression (`SJCAD_HANDSON_SLOWMO=120 npm run test:handson`): **`50/50 PASS`** across Scripts `01`–`10` (`0` console/page/WebGL errors, `0` forbidden `window.__*` hooks, `09-01` = `0.0000%` / `0 px`, `01`–`09` goldens `0` files modified — `100%` byte-identical). Full per-step visual inspection recorded in `docs/handson/reports/2026-11-27-wave-6-track-c-aaf8023.md`.
- **Layer 3 (GitHub Actions CI):** Pending Coordinator push & PR merge (`feat/wave-6-track-c` committed locally, not pushed).

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADR 016 Compliance & `09-01` Golden Parity Discovery:** Appending `machineryGroup` horizontally at `left: 1500px` *after* `assemblyGroup` inside `ribbon-panel-inspect` caused two subtle Chromium layout effects on `09-01.png`: (1) `ribbon-panel-inspect.scrollWidth` increased past `1416px`, causing `openAsmBtn.scrollIntoViewIfNeeded()` to scroll `200px` further right, and (2) `assemblyGroup` lost `:last-child`, gaining `.ribbon-group`'s `padding-right: 14px; border-right: 1px solid`. Placing `machineryGroup` *before* `assemblyGroup` in DOM order (keeping `assemblyGroup` `:last-child`) and positioning `.ribbon-group-machinery-overflow` in vertical overflow (`top: 96px; left: 1120px; height: 60px;`, with `[data-testid="ribbon-panel-inspect"] { overflow-y: auto; }`) kept `scrollWidth` identical to Wave 5 and restored **`0.0000%` (`0 px`)** diff on `09-01.png`!
- **`P-18` Headroom Note:** Post-Wave-6 App JS landed at **`456,860 B`** (`<= 458,000 B` hard cap, `43,140 B` direct reserve + `~5.0 KB` Lever `1B` Wave 7 reserve = `~48.1 KB` entering Wave 7).

## 4. Remaining Work
- None for Track C (`W6-UI`). Ready for independent `@jay-verifier` certification and Merge 3.

## 5. Recommendations for `@planner`
- Proceed to Wave 6 Coordinator close (`chore/wave-6-close`) after Track C certification, then Wave 7 (`M6.3` Movement Kinematics + Horology Workbench UI reusing `panel-helpers.ts`, optionally activating Hamilton's `A2` Lever `1B` `-5.0 KB` reserve if needed).
