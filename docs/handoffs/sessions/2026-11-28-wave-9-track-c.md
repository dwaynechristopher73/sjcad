# Session Handoff Report — `2026-11-28-wave-9-track-c`

- **Slice ID & Branch:** `W9-RIBBON-UX-AND-V1-WIRE` (`feat/wave-9-track-c`, branched from post-Phase-9A `main` `6db8cc2`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~52%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **Commits on Branch:**
  - Code & Tests: `6cdd0d3` (`feat(wave-9-track-c): promote 9-tab ribbon workbench, wire calibration/unit-sync/FSA, and add script 13`)
  - Atomic Layer 2 Goldens: `c5e09ee` (`golden(wave-9): re-baseline 01-12 for 9-tab ribbon and approve 13-w9-daily-shop-ux`)
  - Reports Commit: `HEAD` (`docs(wave-9-track-c): add Layer 2 report and Track C session handoff`)
- **North Star Alignment Check:** `PASS` (`docs/architecture/NORTH-STAR.md` untouched; `scripts/check-bundle-size.mjs` untouched; `P-18` `<= 492,000 B` met with `8,675 B` spare below Wave 9 cap and `16,675 B` below immutable `500,000 B`)

## 1. Completed Deliverables
- **First-Class 9-Tab Ribbon Workbench (`packages/app/src/ui/{state,ribbon}.ts`, `packages/app/src/styles.css`):**
  - Widened `RibbonTab` and exported `RIBBON_TABS` / `RIBBON_TAB_SPECS` for all 9 first-class tabs (`SOLID | SKETCH | LEATHER | ASSEMBLY | MACHINERY | HOROLOGY | CAM | INSPECT | EXPORT`).
  - Deleted all 5 off-screen overflow CSS rules (`.ribbon-group-{sketch,inspect,machinery,horology,cam}-overflow`) and `[data-testid="ribbon-panel-inspect"] { overflow-y: auto; }`; ensured `.ribbon-tabs` displays all 9 tabs unclipped at `1280×720`.
  - Enforced exact `1×` `data-testid` uniqueness across all panel launchers (`inspect-open-leather-btn` & `inspect-open-unroll-btn` -> `LEATHER`; `open-assembly-panel-btn` -> `ASSEMBLY`; `open-machinery-panel-btn` -> `MACHINERY`; `open-horology-panel-btn` -> `HOROLOGY`; `open-cam-panel-btn` -> `CAM`; `inspect-open-params-btn` + `open-surface-analysis-btn` + new `inspect-open-calibration-btn` -> `INSPECT`; `inspect-open-export2d-btn` + new `file-shop-folder-btn` -> `EXPORT`).
  - Scrubbed all remaining internal `M*` milestone tags across `ribbon.ts` and label-only edits on `assembly-panel.ts`, `studio-drawer.ts`, `surface-analysis-panel.ts`, and `sketch-advanced-popover.ts` (preserving ISO `M3–M12`/`M0.6–M2.0` screws and ISO `M7` housing zone).
- **Live Track A + Track B Integration (`packages/app/src/main.ts`):**
  - Mounted `CalibrationPanel` (`inspect-open-calibration-btn`, mutually exclusive right drawer, `Escape` dismissal), loaded persisted `ShopCalibrationProfileV1` synchronously and asynchronously via `createShopCalibrationStore()`, and propagated `sheetMetal.alloyKFactors` live into `MachineryPanel`.
  - Passed `state.displayUnit` into `MachineryPanel.render()`, `HorologyPanel.render()`, `CamPanel.render()`, and `CalibrationPanel.render()` for live `mm`/`µm`/`in` unit sync without double-conversion drift.
  - Wired 1-click vertical tab auto-open (`LEATHER`/`ASSEMBLY`/`MACHINERY`/`HOROLOGY`/`CAM`) with mutually exclusive right drawers and preserved strip toggle buttons.
  - Wired `createLocalFileIoController()` into `New` (`clearActiveFileHandle`), `Open` (FSA `showOpenFilePicker` with `<input type="file">` webdriver/fallback), `Save` (`Ctrl+S` remembered handle / picker / Blob fallback), `Shop Output Folder` (`file-shop-folder-btn`), all 2D/3D/STEP/CAM/Calibration exports (`writeExportArtifact`, byte-exact `K-08`), viewport drag-and-drop (`attachDocumentDropZone` with clean non-crashing `UNSUPPORTED_DROP_FILE` alert on non-JSON drop), and `attachLaunchQueueConsumer` on boot. Zero runtime imports from `@sjcad/{interchange,leather,horology,assembly,cam}`.
- **Tests, Script `13` & Atomic Layer 2 Re-Baseline:**
  - Updated `packages/app/tests/{w8-ui,ui-state}.test.ts` and added `packages/app/tests/w9-ribbon-ux.test.ts` (`5` tests covering 9 tabs, zero overflow CSS, exact `1×` `data-testid` uniqueness, zero `M*` UI labels, and 6-package Single-Side Worker Guard).
  - Updated `packages/app/e2e/{w5-ui,w6-ui,w7-ui,w8-ui,m4-ui-2}.spec.ts` plus Coordinator-approved (#23) 3-line tab navigation update in `packages/app/e2e/w9-metrology-calibration.spec.ts`; added `packages/app/e2e/w9-ribbon-and-fsa.spec.ts`.
  - Updated `packages/app/handson/scripts/{08..12}.handson.ts`, added `packages/app/handson/scripts/13-w9-daily-shop-ux.handson.ts` (`3` steps, `0` `window.__*` hooks) + `docs/handson/scripts/13-w9-daily-shop-ux.md`, visually verified full-size PNGs, committed atomic golden re-baseline `c5e09ee`, and verified `61/61 PASS` + `3/3 PROVED_FAIL`.

## 2. Dual Verification Gate Results (Pre-Certification Builder Evidence for `@jay` + `@hamilton`)
- **Layer 1 (`npm run verify` — `0` errors, `0` warnings, `0` skipped):**
  - `npm run typecheck`: `PASS` (`7/7` workspaces, all tsconfigs including worker/test/e2e/handson/perf)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings across all 7 workspaces + scripts)
  - `npm run test:unit`: `PASS` — **`717/717` Vitest passed across `135/135` files** (`@sjcad/kernel` `289/289` [`52` files, incl. `boundaries.test.ts` `5/5`], `@sjcad/interchange` `55/55` [`18`], `@sjcad/leather` `48/48` [`13`], `@sjcad/horology` `48/48` [`14`], `@sjcad/assembly` `29/29` [`8`], `@sjcad/cam` `42/42` [`8`], `@sjcad/app` `206/206` [`22`])
  - `npm run build` & `node scripts/check-bundle-size.mjs` (`P-18`): **`PASS`**
    - `cad.worker-BlJooBXh.js`: `raw=1,216,964 B`, `brotli=284,762 B`
    - `index-BMmCXW7D.js`: `raw=792,565 B`, `brotli=175,613 B`
    - `occt-wasm-CDrcLAa-.js`: `raw=71,526 B`, `brotli=22,950 B`
    - **App JS Total:** **`483,325 B` / `500,000 B`** (strictly `3` `.js` assets; **`16,675 B`** below `500,000 B`, **`8,675 B`** below Wave 9 `492,000 B` hard cap)
    - **Kernel WASM Total:** **`4,620,162 B` / `5,000,000 B`** (`0` rebuild)
    - **`dist/sw.js`:** **`2,353 B`** (`< 5,000 B`)
  - `npm run test:e2e`: **`PASS` (`29/29` Playwright E2E passed in `1.7m`, `0` console/page/WebGL errors, `E-01`/`E-03`/`E-05` PASS)**
- **Layer 2 (`npm run test:handson` & `prove-failure`):**
  - `npm run test:handson`: **`PASS` (`61/61` across `01`–`13`, max diff `0.0408% << 0.5%`, `0` console/page/WebGL errors, `0` `window.__*` hooks)** — report: `docs/handson/reports/2026-11-28-wave-9-track-c-c5e09ee.md`
  - `npm run test:handson:prove-failure -- --script=13`: **`PROVED_FAIL` (`3/3`: `6.1321%`, `4.8125%`, `5.0868%`)**
- **Allowlist & Boundary Audit (`git diff --name-only main..HEAD`):**
  - Strictly inside Track C Owned Allowlist + Coordinator-approved (#23) `packages/app/e2e/w9-metrology-calibration.spec.ts`.
  - Zero edits to `scripts/check-bundle-size.mjs`, `package.json`, `package-lock.json`, `packages/{kernel,interchange,leather,horology,assembly,cam}/**`, `packages/app/src/worker/**`, `packages/app/src/persistence/**`, `packages/app/src/ui/{calibration,cam,machinery,horology}-panel.ts`, `packages/app/handson/harness.ts`, `docs/{architecture,decisions,benchmarks,roadmap,prompts}/**`, `docs/handoffs/CURRENT-STATE.md`, `wasm/**`, or `.github/**`.
- **Dual Certification Status:** Ready for `@jay` (`jay-verifier`) + `@hamilton` (`hamilton-analyst` Brief `H5`) independent sign-off.

## 3. Architectural Notes
- Removing duplicated `triggerFileDownload`/`triggerBinaryDownload`/`triggerStepDownload` helpers in `main.ts` in favor of `fileIo.writeExportArtifact()` and looping `RIBBON_TAB_SPECS` in `ribbon.ts` kept the entire Phase 9B integration net delta to only `+6,010 B` over post-Phase-9A `main` (`477,315 B -> 483,325 B`), preserving **`16,675 B`** headroom below immutable `500,000 B` for Wave 9 Close and Wave 10+.
