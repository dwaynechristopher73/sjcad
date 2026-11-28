# Wave 9 Phase 9A — Track A (`W9-METROLOGY-CALIBRATION`, `feat/wave-9-track-a`) — 5 Metrology/CAM/Unit Fixes & Persisted `ShopCalibrationProfileV1`

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical IEEE-754 `mm`, UI unit switching `mm`/`µm`/`in`)*
- `docs/architecture/MEASUREMENT-KIT.md` *(Tests 1–6 — authoritative calibration reference)*
- `docs/decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md` *(§2 Phase 9A Track A & harmonized 400-pass stepover contract)*
- `docs/analysis/A5-wave-9-p18-reclamation-calibration-and-v1-packaging.md` *(§3.1–§3.5 exact specs for all 5 metrology loose ends; §4 exact `ShopCalibrationProfileV1` TypeScript schema & bounds invariants; §5.3 Brief `H5` gate)*
- `docs/research/R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md` *(§3.2 `CamGeometrySource` protocol fields, `3d-parallel` true mesh `targetSurfaceFn`, & `5-axis-swarf` Tier 1/2/3 ruled-face selector)*
- `docs/prompts/waves/wave-9/WAVE-9-MANIFEST.md` *(Phase 9A Disjoint File Ownership `A ∩ B = ∅`)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-9-track-a` (branched off post-Stage-0 `main` at `<= 475,000 B`, `workspace: "share"`).
- **Slice Class:** `UI-touching` *(panel/worker/persistence — zero `ribbon.ts`, `styles.css`, `main.ts`, or `goldens/**` edits!)*.
- **Context Budget:** Target `52–62%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-9-track-a.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/src/persistence/shop-calibration-store.ts` *(new)*
  - `packages/app/src/ui/calibration-panel.ts` *(new)*
  - `packages/app/src/ui/{cam-panel,machinery-panel,horology-panel}.ts`
  - `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`
  - `packages/app/tests/w9-metrology-calibration.test.ts` *(new)*
  - `packages/app/e2e/w9-metrology-calibration.spec.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-9-track-a.md`
- **Forbidden Files (enforces `A ∩ B = ∅` & Phase 9B isolation):** `packages/app/src/{main,styles}.*`, `packages/app/src/ui/{state,ribbon,panel-helpers}.ts`, `packages/app/src/persistence/file-io.ts`, `packages/app/public/**`, `packages/app/pwa-sw-plugin.ts`, `scripts/**`, `README.md`, `CHANGELOG.md`, `docs/USER-GUIDE.md`, `packages/app/tests/{w8-ui,file-io,serve-dist,pwa-sw}.test.ts`, `packages/app/handson/**`, `docs/handson/**`, `package.json`, `package-lock.json`, `packages/{kernel,interchange,leather,horology,assembly,cam}/**`, `docs/{architecture,decisions,benchmarks,roadmap,prompts}/**`, `docs/handoffs/CURRENT-STATE.md`.

---

## Goal
Based on the architecture, metrology specs, and disjoint file boundaries above, close all 5 Wave 5–8 metrology/CAM/unit loose ends (`cam-panel.ts:38`, `kFactorOverride` + Test 5, removing silent `1.5 mm` stepover clamp, active document B-Rep CAM machining with explicit demo fallback, and global `mm`/`µm`/`in` sync on Wave 6–8 panels), scrub internal `M*` milestone labels in `{cam,machinery,horology}-panel.ts`, and ship the persisted `ShopCalibrationProfileV1` store and `CalibrationPanel` (`MEASUREMENT-KIT.md` Tests 1–6) while keeping `P-18 <= Stage0 + 11,000 B`, `P-13 = 0`, `P-17 = 0`, and **`01`–`09` (`46/46`) Layer 2 goldens `0.0000%` untouched** (`10`–`12` verified functionally + full-size PNG; atomic `01`–`13` golden refresh deferred to Track C).

## Technical Specification

1. **Defect #1 — INBOX `#27` Label Sync (`packages/app/src/ui/cam-panel.ts:38`, `A5` §3.1):**
   - Change `'T6: 6mm 2F Ball'` -> `'T6: 6mm 3F Ball'` matching `STARTER_SHOP_TOOL_LIBRARY` (`fluteCount: 3`).
   - Add an automated 1:1 contract test in `w9-metrology-calibration.test.ts` verifying every entry in `CAM_TOOL_OPTIONS` matches `findStarterShopTool(id)` across `toolNumber`, `diameterMm`, `fluteCount`, and `kind`.

2. **Defect #2 — `kFactorOverride` & Test 5 Calibration Badge (`machinery-panel.ts`, `protocol.ts`, `cad.worker.ts`, `A5` §3.2):**
   - Add optional numeric input `mach-sm-kfactor-override` (bounds `(0.05, 0.95]`, empty = preset/profile default) to `MachineryPanel` Tab 2 and propagate `kFactorOverride?: number | undefined` through `SheetMetalPreviewRequestParams` -> `handleBuildSheetMetalPreview()` -> `buildSheetMetalPart()` (`U-07 <= 1e-6 mm` on 3D + flat SVG/DXF).
   - Switch the Test 5 amber badge to green `'Owner-Calibrated K-Factor (Test 5)'` **only** when a finite `kFactorOverride` or `owner-calibrated` profile K-factor for the selected alloy is active.

3. **Defect #3 — Remove Silent `1.5 mm` Stepover Clamp (`cad.worker.ts`, `protocol.ts`, `cam-panel.ts`, ADR `019` §2 & `A5` §3.3):**
   - Remove `Math.max(1.5, params.stepoverMm)` (`cad.worker.ts:4984`). Compute `safeMinStepoverMm = Math.max(0.05, Math.ceil(((y1 - y0) / 400) * 100) / 100)`.
   - Honor `params.stepoverMm` **verbatim** whenever `>= safeMinStepoverMm`; if `< safeMinStepoverMm`, clamp to `safeMinStepoverMm`, set `effectiveStepoverMm`, and append an explicit warning in `CamGenerateResultPayload.warnings[]` rendered in `data-testid="cam-warnings"` (throw `RangeError` for `<= 0` or non-finite).

4. **Defect #4 — Active Document B-Rep CAM Machining + Labeled Demo Fallback (`cad.worker.ts`, `protocol.ts`, `cam-panel.ts`, `R12` §3.2 & `A5` §3.4):**
   - Add **optional** properties `readonly geometrySource?: 'active-document' | 'demo-fallback' | undefined;`, `readonly geometrySourceLabel?: string | undefined;`, and `readonly effectiveStepoverMm?: number | undefined;` to `CamGenerateResultPayload` (keeping existing literal fixtures in `w8-ui.test.ts:127–154` compiling with zero edits while `cad.worker.ts` ALWAYS populates all 3 fields on every live response and `w9-metrology-calibration.test.ts` asserts they are defined!).
   - Wire Stage 0's `withActiveDocumentSolidShape()` into `3d-parallel` (`createHybridSurfaceModelFromBRep` + true mesh Z `targetSurfaceFn` for `C-05` gouges) and `5-axis-swarf` (Tier 1 `cone`/`cylinder`, Tier 2 ruled `bspline <= 0.02 mm`, Tier 3 drafted planar walls `0.02 < |nz| < 0.98`, excluding flat vertical `Box 1` walls).
   - Fall back to demo block/cone ONLY when document is empty or has zero swarf-eligible faces, setting `geometrySource: 'demo-fallback'`. Keep `cam-geometry-source-badge` and `cam-warnings` hidden (`hidden = true`) whenever `geometrySource === 'active-document'` and `warnings.length === 0` (preserving `12-01` golden `0.0000%` clean). Guarantee `P-13 = 0` (`releaseShape` in `finally`).

5. **Defect #5 — Global `mm`/`µm`/`in` Display Unit Sync & Panel `M*` Label Scrub (`machinery-panel.ts`, `horology-panel.ts`, `cam-panel.ts`, `A5` §3.5):**
   - Accept optional `displayUnit: DisplayUnit = 'mm'` in `MachineryPanel`, `HorologyPanel`, and `CamPanel` (defaulting to `'mm'` so `main.ts` stays untouched until Track C!). Convert via `@sjcad/kernel/precision` (`fromCanonicalMm`/`toCanonicalMm`, round-trip `<= 1e-12 mm`), store canonical `mm` in panel state & RPCs, and update `<input>.value` ONLY on `displayUnit` change or preset select (zero keystroke double-conversion). Keep `CamPanel` Tab 3 `G21`/`G20` output selector independent.
   - Scrub visible internal `M*` milestone tags in `{cam,machinery,horology}-panel.ts` (`cam-panel.ts:52–53,299`, `machinery-panel.ts:246,389`, `horology-panel.ts:388,561`) so zero internal milestone labels appear in those panels.

6. **Persisted `ShopCalibrationProfileV1` Store & `CalibrationPanel` (`A5` §4):**
   - Implement `packages/app/src/persistence/shop-calibration-store.ts` (`schemaVersion: '1.0.0'`, `localStorage` shadow + IndexedDB `sjcad:shop-calibration:v1`, strict bounds validation rejecting unverified `cnc.sourceTag: 'owner-calibrated'` unless `airCutVerified === true && couponMaxErrorMm <= 0.05`, canonical `mm` storage, `K-08` zero-timestamp leak, JSON export/import & reset).
   - Implement compact `packages/app/src/ui/calibration-panel.ts` (`panel-helpers.ts`, `0` `@sjcad/*` domain runtime imports) surfacing Tests 1–6 status badges, quick inputs, and JSON export/import/reset (ready for Track C to mount in `main.ts`).

## Non-Goals
- Do not edit `main.ts`, `ribbon.ts`, `styles.css`, `state.ts`, `file-io.ts`, `public/*`, `scripts/*`, or any golden PNG under `docs/handson/goldens/**`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-9-track-a.md` (`SESSION-REPORT-TEMPLATE.md`). PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H5` `A5` §5.3 `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/warnings/skipped, 6-package Single-Side Worker Guard `0` violations); `w9-metrology-calibration.test.ts` proves `'3F Ball'` 1:1 tool match, `kFactorOverride` `U-07 <= 1e-6 mm`, verbatim `0.50 mm` `3d-parallel` stepover (`0` silent `1.5 mm` clamp), active B-Rep `3d-parallel`/`5-axis-swarf` (`P-13 = 0`), `mm`/`µm`/`in` round-trip `<= 1e-12 mm`, zero `M*` strings in `{cam,machinery,horology}-panel.ts`, and `ShopCalibrationProfileV1` persistence; `check-bundle-size.mjs` reports `<= Stage0 + 11,000 B` across `3` `.js` assets; and desktop `npm run test:handson` passes **`01`–`09` (`46/46` untouched `0.0000%` PASS)** plus full functional/E2E & full-size PNG visual inspection of `10`–`12` (`0` console/page/WebGL errors; golden refresh deferred to Track C), certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track A's Owned Allowlist (`A ∩ B = ∅`, `0` edits to `main.ts`/`ribbon.ts`/`styles.css`/`goldens/**`).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Submitting `cnc.sourceTag: 'owner-calibrated'` without `airCutVerified === true && couponMaxErrorMm <= 0.05` is rejected; `5-axis-swarf` on undrafted `Box 1` returns `geometrySource: 'demo-fallback'` with explicit warning & amber badge (`P-13 = 0`); and `3d-parallel` exceeding `400` passes emits `warnings[]` + `effectiveStepoverMm` instead of silently clamping.
