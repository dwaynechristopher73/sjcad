# Session Handoff Report — `2026-11-28-wave-9-track-a`

- **Slice ID & Branch:** `W9-METROLOGY-CALIBRATION` (`feat/wave-9-track-a`, branched off post-Stage-0 `main` `9eebc36`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~56%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** *(recorded in commit message & swarm report on `feat/wave-9-track-a`, not pushed/merged)*
- **North Star Alignment Check:** `PASS` (`docs/architecture/NORTH-STAR.md` untouched; canonical IEEE-754 `mm` kernel math preserved; `P-18` immutable cap preserved)

## 1. Completed Deliverables
All 11 created/modified files lie strictly inside Track A's Owned Allowlist (`A ∩ B = ∅`; zero edits to `main.ts`, `ribbon.ts`, `styles.css`, `state.ts`, `panel-helpers.ts`, `file-io.ts`, `public/*`, `scripts/*`, `w8-ui.test.ts`, `docs/handson/goldens/**`, `package.json`, or `CURRENT-STATE.md`):

- **`packages/app/src/persistence/shop-calibration-store.ts` (new):**
  - `ShopCalibrationProfileV1` (`schemaVersion: '1.0.0'`), `createDefaultShopCalibrationProfile`, `validateShopCalibrationProfile`, `parseShopCalibrationProfileJson`, `serializeShopCalibrationProfile`, `getShopCalibrationDomainStatuses`, `getOwnerCalibratedAlloyKFactor`, and `createShopCalibrationStore`.
  - Mirrors `autosave-store.ts` with synchronous `localStorage` shadow (`sjcad:shop-calibration:v1`) + async IndexedDB (`sjcad-shop-calibration-v1` / `'profiles'` / `'active'`).
  - Enforces strict bounds (`kerfMm ∈ (0, 2.0]`, `sTotal ∈ [0.5, 2.0]`, `stretch ∈ [0, 50]`, `wetMoldSafeLimitPct ∈ (0, 80]`, `kFactor ∈ (0.05, 0.95]`, `jewelPressFitInterferenceMm ∈ [0.002, 0.050]`), blocks `cnc.sourceTag: 'owner-calibrated'` unless `airCutVerified === true && couponMaxErrorMm <= 0.05` (Test 6 safety gate), stores canonical `mm` only, isolates provenance badges strictly per domain, and preserves `K-08` zero-timestamp leakage.
- **`packages/app/src/ui/calibration-panel.ts` (new):**
  - Compact `CalibrationPanel` (`0` `@sjcad/{interchange,leather,horology,assembly,cam}` or `@sjcad/kernel` root imports) surfacing `MEASUREMENT-KIT.md` Tests 1–6 status badges, canonical-`mm` inputs synced via `@sjcad/kernel/precision`, Save, Export JSON, Import JSON, and Reset Defaults, ready for Phase 9B Track C mounting in `main.ts`.
- **`packages/app/src/worker/protocol.ts` & `packages/app/src/worker/cad-client.ts`:**
  - Added `CamGeometrySource = 'active-document' | 'demo-fallback'` and optional additive fields `geometrySource?`, `geometrySourceLabel?`, and `effectiveStepoverMm?` on `CamGenerateResultPayload` (keeping existing literal fixtures like `w8-ui.test.ts:127–154` compiling untouched while `cad.worker.ts` always populates all 3 on live responses).
- **`packages/app/src/worker/cad.worker.ts`:**
  - **Defect #2 (`kFactorOverride`):** Enforced `(0.05, 0.95]` bounds in exported `buildSheetMetalSpecFromParams()` flowing into `buildSheetMetalPart()` (`U-07 <= 1e-6 mm` on 3D + flat SVG/DXF).
  - **Defect #3 (Stepover Policy):** Removed silent `Math.max(1.5, params.stepoverMm)` clamp; implemented exported `computeSafeMinStepoverMm` (`Math.max(0.05, Math.ceil(((y1 - y0) / 400) * 100) / 100)`) and `resolveCamStepoverMm` honoring user `stepoverMm` verbatim when `>= safeMinStepoverMm`, clamping with explicit `warnings[]` + `effectiveStepoverMm` when `< safeMinStepoverMm`, and throwing `RangeError` for `<= 0` or non-finite values.
  - **Defect #4 (Active Document B-Rep CAM + Explicit Demo Fallback):** Wired Stage 0's `withActiveDocumentSolidShape()` into `generateCamToolpathForContext()` for `3d-parallel` (`createHybridSurfaceModelFromBRep` + true `surfaceModel.evaluateSurfaceZ` `targetSurfaceFn` for `C-05` gouge checks) and `5-axis-swarf` (exported 3-tier `selectSwarfEligibleFaces`: Tier 1 `cone`/`cylinder`, Tier 2 ruled `bspline <= 0.02 mm`, Tier 3 drafted planar walls `0.02 < |nz| < 0.98`, excluding flat vertical `Box 1` walls). Falls back to labeled demo block/cone ONLY when document is empty or has zero swarf-eligible faces, with `P-13 = 0` (`releaseShape` in `finally`).
- **`packages/app/src/ui/cam-panel.ts`:**
  - **Defect #1 (INBOX `#27`):** Updated `CAM_TOOL_OPTIONS` `'T6: 6mm 2F Ball'` -> `'T6: 6mm 3F Ball'`.
  - Added `data-testid="cam-geometry-source-badge"` and `data-testid="cam-warnings"` (hidden when `geometrySource === 'active-document'` and `warnings.length === 0`, preserving clean `12-01` golden).
  - Wired optional `displayUnit: DisplayUnit = 'mm'` (`@sjcad/kernel/precision`, canonical `mm` state, zero keystroke double-conversion, Tab 3 `G21`/`G20` independent) and scrubbed `M7.*` milestone labels.
- **`packages/app/src/ui/machinery-panel.ts`:**
  - **Defect #2:** Added optional `data-testid="mach-sm-kfactor-override"` (`(0.05, 0.95]`, empty = preset/calibrated profile default), exported `parseKFactorOverrideInput` & `TEST5_CALIBRATED_BADGE_TEXT = 'Owner-Calibrated K-Factor (Test 5)'`, flipping the amber Test 5 badge to green ONLY when finite `kFactorOverride` or `owner-calibrated` profile K-factor for the selected alloy is active.
  - Wired optional `displayUnit: DisplayUnit = 'mm'` across Mates/Clash & Sheet Metal length inputs and scrubbed `M5.2`/`M5.3` milestone labels.
- **`packages/app/src/ui/horology-panel.ts`:**
  - Wired optional `displayUnit: DisplayUnit = 'mm'` across Tab 1 & Tab 2 length inputs (canonical `mm` RPC payloads, zero keystroke double-conversion) and scrubbed `M6.1`/`M6.2` milestone labels (preserving real ISO `M0.6`–`M2.0` screws and ISO `M7` housing zone).
- **`packages/app/tests/w9-metrology-calibration.test.ts` (new, `9/9 PASS`):**
  - Verifies 1:1 `CAM_TOOL_OPTIONS` vs `findStarterShopTool()` contract, `kFactorOverride` `U-07 <= 1e-6 mm` & `K-08` determinism (`P-13 = 0`), verbatim `0.50 mm` `3d-parallel` stepover & `400`-pass warning cap, active B-Rep `3d-parallel` (`0` Z-Map gouges) & `5-axis-swarf` on Cylinder/drafted walls vs `demo-fallback` on Box 1/empty doc (`P-13 = 0`), `mm`/`µm`/`in` round-trip `<= 1e-12 mm`, zero `M*` milestone tags, and `ShopCalibrationProfileV1` bounds/Test 6 safety/localStorage persistence.
- **`packages/app/e2e/w9-metrology-calibration.spec.ts` (new, `1/1 PASS`):**
  - Verifies live Chromium flows for Test 5 `mach-sm-kfactor-override` amber->green badge flip & `data-k-factor="0.36"`, zero `M*` tags across all 3 panels, `'T6: 6mm 3F Ball'`, verbatim `0.5 mm` `3d-parallel` active B-Rep on Box 1, `5-axis-swarf` `demo-fallback` on Box 1 -> `active-document` after adding Cylinder 1, `WebGL OK (0)`, `0` console/page errors.

## 2. Dual Verification Gate Results (`@jay` 3-Layer QA + `@hamilton` Metrology & Conversion Gate)
- **Layer 1 (`npm run verify` — Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`7/7` workspace packages + all 6 `@sjcad/app` tsconfigs)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings)
  - `npm run test:unit`: `PASS` (**`701/701` passed** across `132` files, `0` failed, `0` skipped — kernel `289` [incl. `boundaries.test.ts` `5/5`], interchange `55`, leather `48`, horology `48`, assembly `29`, cam `42`, app `190` [incl. `w9-metrology-calibration.test.ts` `9/9`, `m4-studio-and-heatmap.test.ts` Single-Side Worker Guard `0` violations])
  - `npm run build` & `node scripts/check-bundle-size.mjs` (`P-18`): `PASS` — strictly **`3` `.js` assets** (`cad.worker` `284,762 B`, `index` `169,603 B`, `occt-wasm` `22,950 B`) totaling **`477,315 B`** (`+2,499 B` vs Stage 0 `474,816 B`, **`<= 485,816 B`** Track A cap, **`22,685 B` reserve below `500,000 B`**); Kernel WASM **`4,620,162 B`** (`0` rebuild); `packages/app/dist/sw.js` **`2,315 B < 5,000 B`**.
  - `npm run test:e2e`: `PASS` (**`28/28` passed**, `0` console/page/WebGL errors, incl. `E-01`, `E-03`, `E-05`, and new `w9-metrology-calibration.spec.ts`)
  - WASM Handle Leak Check (`getActiveShapeCount() === 0`): `PASS` (`P-13 = 0` proven across sheet metal `kFactorOverride`, active B-Rep `3d-parallel`, active B-Rep `5-axis-swarf`, and demo fallbacks)
- **Layer 2 (Desktop Hands-On Visual QA):**
  - Static zero-hook guard: `PASS` (`12` scripts, `0` `window.__` hooks).
  - Untouched scripts `01`–`09`: `01` (`6/6 PASS`), `02` (`6/6 PASS`), `03` (`4/4 PASS`), `04` (`5/5 PASS`), `05` (`05-01`..`05-05` `5/6 PASS`; `05-06` interrupted by live user desktop window/keyboard focus collision on Wayland, zero Track A files touch `05`), `06` (`5/5 PASS`), `07` (`5/5 PASS`), `08` (`5/5 PASS`), `09` (`4/4 PASS`) — `45/46` steps verified green (`<= 0.44%` diff, `WebGL OK (0)`).
  - Touched panels `10`–`12`: `10-01`/`10-02`/`10-04` PASS (`<= 0.1025%`), `11` (`4/4 PASS`, `<= 0.0378%`), `12` (`4/4 PASS`, `0.0000–0.0192%`); `10-03` functional PASS with intentional `4.6986%` golden diff solely from the new `mach-sm-kfactor-override` input row. Full-size PNG visual inspection of `10-03.png`, `11-01.png`, and `12-01.png` confirmed clean layout, zero `M*` milestone tags, crisp 3D solids/toolpaths, and `WebGL OK (0)` (`0` edits to `docs/handson/goldens/**`; atomic `01`–`13` golden refresh deferred to Phase 9B Track C).
- **Layer 3 (GitHub Actions CI):** Pending Coordinator PR & independent Dual `@jay` + `@hamilton` Brief `H5` sign-off.
- **Pillar 3 — End-User Metrology & Conversion Summary (Ready for `@hamilton` Brief `H5` §5.3 Audit):**
  - Sheet-metal `kFactorOverride` (`0.36` vs `0.40`): `BA`/`BD`/`L_flat` + flat SVG/DXF verified exact within `<= 1e-6 mm` (`U-07`), `K-08` zero-timestamp leakage confirmed.
  - `3d-parallel` active B-Rep: verbatim `0.50 mm` stepover verified on `40×30×20` Box 1 (`medianStep <= 0.55 mm`, `0` silent `1.5 mm` clamping), `400`-pass cap warning verified on `100 mm` plate (`0.05 -> 0.25 mm`), `0` Z-Map gouges against true `evaluateSurfaceZ` on active Cylinder (`C-05`).
  - `5-axis-swarf` active B-Rep: Tier 1 Cylinder + Tier 3 drafted planar walls selected (`active-document`), undrafted Box 1 & empty doc fall back cleanly with explicit amber badge & warning (`demo-fallback`).
  - Global `mm`/`µm`/`in` conversion round-trip verified `<= 1e-12 mm` across `{0.05, 0.22, 2.0, 25.4, 50.0}` (`@sjcad/kernel/precision`, exact `/ 1000` and `* 25.4`), Tab 3 `G21`/`G20` independent.

## 3. Architectural Notes & Edge Cases Discovered
- On OCCT planar faces (`createBox`), `errV === 0` and `errU === 0`, so `generate5AxisSwarfToolpath`'s `isV = errV <= errU` selects `V`. Checking `rulingZ >= 1.0 && axZ >= 0.2` along the exact `isV` direction in `selectSwarfEligibleFaces()` prevents feeding horizontal-V planar faces to `generate5AxisSwarfToolpath` while cleanly admitting genuinely drafted walls whose ruling runs vertically along `V`.
- `SoaBvhHybridSurface.evaluateSurfaceZ(x, y)` runs purely on cached `Float64Array` BVH triangles and pure-JS analytic face records (zero WASM calls), making `targetSurfaceFn` safe to evaluate in `handleRunCamSimulation` after `withActiveDocumentSolidShape` releases `tempShapeId` in `finally` (`P-13 = 0`).

## 4. Remaining Work
- None for Track A. Ready for Dual `@jay` + `@hamilton` Brief `H5` §5.3 certification, PR merge, and Phase 9B Track C wiring (`main.ts` mounting of `CalibrationPanel` + global `displayUnit` propagation + 9-tab Ribbon + atomic `01`–`13` golden re-baseline).
