# Wave 9 Phase 9B — Track C (`W9-RIBBON-UX-AND-V1-WIRE`, `feat/wave-9-track-c`) — First-Class 9-Tab Ribbon Workbench, Live Track A/B Wiring & Atomic Layer 2 Re-Baseline (`P-18 <= 492,000 B`)

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or `P-18` caps)*
- `docs/decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md` *(§2 Phase 9B Track C, §3 `P-18 <= 492,000 B` hard final cap)*
- `docs/research/R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md` *(§3.1 exact 9-tab Ribbon Workbench layout, `data-testid` uniqueness map, CSS deletions `styles.css:3235–3571`, exact E2E/hands-on updates, & atomic Layer 2 golden re-baseline protocol)*
- `docs/analysis/A5-wave-9-p18-reclamation-calibration-and-v1-packaging.md` *(§2.3 `<= 492,000 B` final budget, §5.2–§5.4 Brief `H5` gates)*
- `docs/prompts/waves/wave-9/WAVE-9-MANIFEST.md`
- Merged Phase 9A modules now live on `main`: `packages/app/src/persistence/{shop-calibration-store,file-io}.ts`, `packages/app/src/ui/{calibration,cam,machinery,horology}-panel.ts`.

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-9-track-c` (branched off post-Phase-9A `main` AFTER Stage 0 + Track A + Track B merge, `workspace: "share"`).
- **Slice Class:** `UI-touching` *(sole owner of Ribbon, `main.ts`, `styles.css`, and atomic Layer 2 golden re-baseline `01`–`13`)*.
- **Context Budget:** Target `55–64%` context; hard stop at `70%` with clean `9B-a` (Ribbon + Wiring + E2E) / `9B-b` (Atomic Layer 2 Re-Baseline) checkpoint valve (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-9-track-c.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/src/ui/{state,ribbon}.ts`
  - `packages/app/src/styles.css`
  - `packages/app/src/main.ts`
  - `packages/app/src/ui/{assembly-panel,studio-drawer,surface-analysis-panel,sketch-advanced-popover}.ts` *(strictly label-only `M*` milestone string scrub — zero logic changes!)*
  - `packages/app/tests/{w8-ui,ui-state}.test.ts`, `packages/app/tests/w9-ribbon-ux.test.ts` *(new)*
  - `packages/app/e2e/{w5-ui,w6-ui,w7-ui,w8-ui,m4-ui-2}.spec.ts`, `packages/app/e2e/w9-ribbon-and-fsa.spec.ts` *(new)*
  - `packages/app/handson/scripts/{08-*,09-*,10-*,11-*,12-*}.handson.ts`, `packages/app/handson/scripts/13-w9-daily-shop-ux.handson.ts` *(new)*
  - `docs/handson/scripts/13-w9-daily-shop-ux.md` *(new)*
  - `docs/handson/goldens/{01..13}-*/**` *(ONE dedicated atomic `golden(wave-9): ...` commit after full-size inspection!)*
  - `docs/handson/reports/<YYYY-MM-DD>-wave-9-track-c-<sha>.md` & `docs/handoffs/sessions/<YYYY-MM-DD>-wave-9-track-c.md`
- **Forbidden Files:** `scripts/check-bundle-size.mjs`, `package.json`, `package-lock.json`, `packages/*/package.json`, `packages/{kernel,interchange,leather,horology,assembly,cam}/**`, `packages/app/src/worker/**`, `packages/app/src/persistence/**`, `packages/app/src/ui/{calibration,cam,machinery,horology}-panel.ts`, `packages/app/handson/harness.ts`, `docs/{architecture,decisions,benchmarks,roadmap,prompts}/**`, `docs/handoffs/CURRENT-STATE.md`, `wasm/**`, `.github/**`.

---

## Goal
Based on the architecture, merged Phase 9A modules, and file boundaries above, deliver the polished `v1.0.0-rc.1` daily-shop Workbench: promote all 9 vertical tabs (`SOLID | SKETCH | LEATHER | ASSEMBLY | MACHINERY | HOROLOGY | CAM | INSPECT | EXPORT`), delete every off-screen overflow strip and `M*` internal UI label, wire live Track A (`CalibrationPanel` + global `mm`/`µm`/`in` unit sync) and live Track B (`file-io.ts` FSA Save/Open/Shop Folder + drag-drop + `launchQueue`) into `main.ts`, update affected E2E/hands-on scripts plus new Script `13-w9-daily-shop-ux`, and execute the atomic Layer 2 golden re-baseline (`01`–`13` PASS + `PROVED_FAIL`) strictly inside **`P-18 <= 492,000 B`** (`>= 8,000 B` reserve below immutable `500,000 B`).

## Technical Specification

1. **First-Class 9-Tab Ribbon Workbench (`state.ts`, `ribbon.ts`, `styles.css`, `R12` §3.1):**
   - Widen `RibbonTab` (`state.ts:160`) to `'solid' | 'sketch' | 'leather' | 'assembly' | 'machinery' | 'horology' | 'cam' | 'inspect' | 'export'`.
   - Delete all 5 off-screen overflow rules in `styles.css:3235–3571` (`.ribbon-group-{sketch,inspect,machinery,horology,cam}-overflow`) and `[data-testid="ribbon-panel-inspect"] { overflow-y: auto; }`.
   - Scrub all remaining internal milestone labels (`(M3.4c)`, `SURFACE & M5.1`, `(M4)`, `(M4.1)`, `(M5.1)`, `(M5.2/M5.3)`, `(M6.1/M6.2)`, `(M7.1–M7.3)`, `(M7.2)`) from visible titles/tooltips across `ribbon.ts` AND `{assembly-panel,studio-drawer,surface-analysis-panel,sketch-advanced-popover}.ts` (`assembly-panel.ts:114`, `studio-drawer.ts:449,595,832,1275`, `surface-analysis-panel.ts:94,114–116`, `sketch-advanced-popover.ts:103` — strictly label-only string scrub, zero logic edits; combining with Track A's scrub of `{cam,machinery,horology}-panel.ts` for **0 `M*` strings anywhere in v1.0 UI**!).
   - Enforce **exact `1×` `data-testid` uniqueness** (`R12` §3.1): move `inspect-open-leather-btn` & `inspect-open-unroll-btn` -> `LEATHER`; `open-assembly-panel-btn` -> `ASSEMBLY`; `open-machinery-panel-btn` -> `MACHINERY`; `open-horology-panel-btn` -> `HOROLOGY`; `open-cam-panel-btn` -> `CAM`; `open-surface-analysis-btn` + `inspect-open-params-btn` + new `inspect-open-calibration-btn` -> `INSPECT`; `inspect-open-export2d-btn` + new `file-shop-folder-btn` -> `EXPORT`. Clicking a dedicated vertical tab (`LEATHER`/`ASSEMBLY`/`MACHINERY`/`HOROLOGY`/`CAM`) activates its strip and auto-opens its panel if closed.

2. **Live Track A + Track B Main-Thread Integration (`packages/app/src/main.ts`):**
   - Mount Track A's `CalibrationPanel` (`inspect-open-calibration-btn`, mutually exclusive right drawer), load persisted `ShopCalibrationProfileV1` on startup, and pass `state.displayUnit` into `MachineryPanel.render()`, `HorologyPanel.render()`, and `CamPanel.render()` so global `mm`/`µm`/`in` switching works live across all panels.
   - Wire Track B's `createLocalFileIoController()` into `New` (`clearActiveFileHandle`), `Open`, `Save` (`Ctrl+S`), `Shop Output Folder` (`file-shop-folder-btn`), all 2D/3D/CAM export downloads (`writeExportArtifact` preserving byte-exact `K-08` payloads), viewport drag-and-drop `.sjcad.json` open, and `attachLaunchQueueConsumer` on boot. Enforce 6-package Single-Side Worker Guard (`0` violations).

3. **Test Updates, Script `13` & Atomic Layer 2 Golden Re-Baseline (`R12` §3.1 & §5):**
   - Update `packages/app/tests/w8-ui.test.ts:255` (replace `.ribbon-group-cam-overflow` check with `ribbon-tab-cam` + zero off-screen `left: 1120px`/`1320px` overflow rules) and add `w9-ribbon-ux.test.ts` (9 tabs, zero `M*` labels, unique `data-testid`s).
   - Update tab clicks in `e2e/{w5-ui,w6-ui,w7-ui,w8-ui,m4-ui-2}.spec.ts` and `handson/scripts/{08..12}.handson.ts`; add `e2e/w9-ribbon-and-fsa.spec.ts` (9-tab navigation, `CalibrationPanel` persistence, drag-and-drop `.sjcad.json`, invalid-file alert).
   - Author `packages/app/handson/scripts/13-w9-daily-shop-ux.handson.ts` (`3–4` steps, `0` `window.__*` hooks: 9-tab ribbon overview, `CAM` tab active-B-Rep `3d-parallel`, `INSPECT` -> `Shop Calibration` drawer) + `docs/handson/scripts/13-w9-daily-shop-ux.md`.
   - Execute **ONE atomic golden commit** (`golden(wave-9): re-baseline 01–12 for 9-tab ribbon and approve 13-w9-daily-shop-ux`) after primary-model full-size PNG inspection of representative `01`–`12` + all `13` frames, then verify full `npm run test:handson` (`100% PASS`) AND `npm run test:handson:prove-failure` (`PROVED_FAIL`).

## Non-Goals
- Do not modify `scripts/check-bundle-size.mjs`, `package.json` versions, `worker/*`, or any headless package.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
npm run test:handson
npm run test:handson:prove-failure -- --script=13
git diff --name-only main..HEAD
```
Write `docs/handson/reports/<YYYY-MM-DD>-wave-9-track-c-<sha>.md` & `docs/handoffs/sessions/<YYYY-MM-DD>-wave-9-track-c.md`. PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H5` `A5` §5.2/§5.4 `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/warnings/skipped, `E-01`/`E-03`/`E-05` PASS, 6-package Single-Side Worker Guard `0` violations); `node scripts/check-bundle-size.mjs` reports strictly `3` `.js` assets totaling **`<= 492,000 B`** App JS Brotli `q=11` (`>= 8,000 B` reserve below `500,000 B`, `4,620,162 B` WASM, `dist/sw.js < 5,000 B`); and desktop `npm run test:handson` passes **`100%` across `01`–`13`** (`<= 0.5%` diff, `0` console/page/WebGL errors, `PROVED_FAIL` confirmed), certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` touches exclusively Track C's Owned Allowlist (`0` edits to `scripts/check-bundle-size.mjs`, `package.json`, `worker/**`, or headless packages), and every panel-launch `data-testid` appears exactly once in the DOM with `0` off-screen `1120px`/`1320px` overflow CSS rules.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Dropping a non-JSON file onto the viewport displays a clean non-crashing `documentAlert` banner (`0` console/page errors); switching global units `mm -> in -> µm -> mm` updates Wave 6–8 panels cleanly without double-conversion drift; and `test:handson:prove-failure` proves blank-canvas detection fires cleanly on Script `13`.
