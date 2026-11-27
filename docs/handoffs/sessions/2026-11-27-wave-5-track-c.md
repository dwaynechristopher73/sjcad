# Session Handoff Report — Wave 5 Track C (`W5-UI`)

- **Date:** `2026-11-27`
- **Role / Worker:** `washington-track-c` (`@continental-builder`)
- **Branch:** `feat/wave-5-track-c` (off `main` `800db8b`)
- **Status:** **`COMPLETE`** (all 4 UI deliverables + unit tests + `w5-ui.spec.ts` E2E + Layer 2 `09-w5-assembly-spline-extents` approved & `46/46 PASS`; no `W5-UI-a`/`W5-UI-b` split needed)
- **Commits (local on `feat/wave-5-track-c`, not pushed):**
  - `8130060` — `feat(app): Wave 5 Track C (W5-UI) — M5.1 Assembly Workbench, 2D Sketch Spline/G2, widened Extrude/Sweep PMs & OR-03/OR-04 shop-readiness`
  - `800c9fb` — `golden(09-w5-assembly-spline-extents): approve 09-01..09-04 — primary-model verified M5.1 Assembly/BOM/XCAF STEP, 2D Fit-Point Spline/G2, thin tapered Extrude & OR-03/OR-04 Bridgeport DRO`
  - Reports commit (`HEAD`) — `docs(handson): add Wave 5 Track C Layer 2 report and session handoff`

---

## 1. Delivered Scope (Consuming Already-Merged `main` APIs Only)
1. **Interactive `M5.1` Assembly Tree, BOM, Mass/Inertia & AP242 XCAF STEP Workbench:**
   - Worker RPCs `LOAD_ASSEMBLY_PRESET`, `UPDATE_ASSEMBLY_INSTANCE`, `EXPORT_ASSEMBLY_STEP`, `CLEAR_ASSEMBLY` strictly inside `packages/app/src/worker/cad.worker.ts` (consuming `@sjcad/assembly` + `@sjcad/interchange` `exportAssemblyToXcafStep`) with 2 multi-level 3-tier presets (`voron-3level-mini`, `gearbox-subassembly`), zero-copy `Transferable` prototype buffers, deterministic BOM + parallel-axis mass/CoM/inertia, and `P-13 = 0` cleanup on reload/clear/dispose.
   - Main-thread `packages/app/src/ui/assembly-panel.ts` (`0` `@sjcad/*` runtime imports) with expand/collapse tree, per-instance visibility & suppress toggles, BOM table, mass/CoM/inertia readout, AP242 XCAF STEP download, and bidirectional `AssemblyViewportRenderer` 3D raycast/highlight wiring in `packages/app/src/viewport/viewport.ts` + `packages/app/src/main.ts`.
2. **Interactive 2D Sketcher Spline (`controlPoint` / `fitPoint`) & `G2` Constraint UI:**
   - Imports runtime spline math strictly from `@sjcad/kernel/sketch-spline` (`createControlPointSplinePrimitives`, `createFitPointSplinePrimitives`, `evaluateSketchSpline2D`, `discretizeSketchSpline2D`, `getSplinePointIds`).
   - Added `'spline-control'` and `'spline-fit'` drawing tools (`>= 3` points, `Enter` or double-click commit, `Escape` cancel, endpoint snapping) and `'g2'` curvature-continuity constraint tool (with explicit non-crashing diagnostic on incompatible selections) in `packages/app/src/sketch/{sketch-session,sketch-overlay,sketch-snapping}.ts`.
   - Widened `SOLVE_SKETCH_PREVIEW` / `SKETCH_SOLVED` to `M4SketchEntity` / `M4SketchConstraint`; renders smooth SVG `<path>`, dashed control polygon (`polyline.sketch-spline-control-poly`), and `G2` badge. Extended `toCommitSketchData()` to lower `SketchSplineEntity` via `discretizeSketchSpline2D()` and strip `'g2'` cleanly at commit time.
3. **Widened `M3.4c` Extrude & Sweep PropertyManager Controls:**
   - Extrude PM (`packages/app/src/ui/{state,property-manager}.ts`, `main.ts`): added `'upToNext'`, `'upToFace'`, `'offsetFromFace'` (with 3D face picking) + collapsible `<details data-testid="pm-extrude-advanced">` exposing signed `taperAngleDeg` (`(-85°, +85°)` -> `taperAngleRad`) and `thinFeature` (`wallThicknessMm`, `side`, `joinType`).
   - Sweep PM (`packages/app/src/ui/{m3-construct-drafts,property-manager-construct}.ts`): added `'auxiliary'` mode + collapsible `<details data-testid="pm-sweep-advanced">` exposing `auxSpine`, `guideContact`, `curvilinearEquivalence` (default `false`), and `twistAngleDeg` -> `twistAngleRad`.
4. **Hamilton's `OR-03` & `OR-04` Shop-Readiness Wiring (`A1` §3.1 & §3.3):**
   - Created pure-TS `packages/app/src/ui/shop-readiness.ts` (`UI_CASTING_SHRINK_PRESETS`, `UI_SCALE_QUICK_PRESETS`, `UI_RESIN_CHORD_PRESETS`, `REFERENCE_DEFAULT_SHRINK_WARNING = 'Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2'`, exact reciprocal `computeReciprocalShrinkFactor` = `L_cad / L_metal`).
   - Wired `EXPORT_TIER1_3D` in `cad.worker.ts` + `studio-drawer.ts` (`tier1-shop-toggle-btn` in `1:1 LASER SVG` header, `tier1-shop-panel` `hidden = true` by default right after `#tier13dStatus`) for casting shrink scaling, resin DLP chord re-tessellation, and `machineMode: 'manual-knee-mill-dro' | 'cnc-mill' | 'casting-pattern'` auto-harvesting `extractHoleDroMetadata()` with `MANUAL-DRO-ZERO` and `0` CNC G-code tokens (plus non-crashing 0-hole note).
   - Updated `packages/app/src/ui/{m34c-drafts,property-manager-m34c}.ts`: dual `mm` (`0.001 mm`) & `in` (`0.0001 in`) `formatHoleDroPreview`, `computeDefaultDraftFeatureDraft` aligned to `'2'` (`2.0°`), `computeDefaultScaleBodyDraft` aligned to `'1.0'` with explicit `reference-default` alloy quick-fill buttons.

---

## 2. Verification Summary
- **`npm run typecheck`:** **PASS** (`7/7` workspaces, `18/18` tsconfigs, `0` errors)
- **`npm run lint`:** **PASS** (`0` errors, `0` warnings)
- **`npm run test:unit`:** **PASS** — **`100` files, `569` passed, `0` failed, `0` skipped** (`@sjcad/kernel` `48/277`, `@sjcad/interchange` `16/50`, `@sjcad/leather` `13/48`, `@sjcad/horology` `4/14`, `@sjcad/assembly` `5/20`, `@sjcad/cam` `1/3`, `@sjcad/app` `13/157` incl. `m4-studio-and-heatmap.test.ts` Single-Side Worker Guard with `0` exemptions & new `w5-ui.test.ts` `6/6`)
- **`npm run build && node scripts/check-bundle-size.mjs` (`P-18`):** **PASS**
  - Strictly **`3` `.js` assets:** `cad.worker` (`199,436 B`), `index` (`223,846 B`), `occt-wasm` (`22,950 B`)
  - **App JS Brotli `q=11`:** **`446,232 B`** (`<= 450,000 B` Wave 5 cap — **`53,768 B` safety margin** below `500,000 B` hard gate; combines cleanly with Track B's `+3,020 B` `setup-sheet.ts` delta to `~449.2 KB <= 450,000 B`!)
  - **Kernel WASM Brotli `q=11`:** **`4,620,162 B`** (`<= 5,000,000 B`)
- **`npm run test:e2e` (Playwright):** **`22/22 passed`** (`0` failed, `0` skipped; `E-01` offline COOP/COEP PASS, `E-03` 50 killed-tab crash recovery PASS, `E-05` `0` console/page/WebGL errors, all `4/4` `e2e/w5-ui.spec.ts` specs PASS)
- **ADR `013` Layer 2 Hands-On Visual Verification (`Q-05`):**
  - Static Zero-Hook Guard: **PASS** (`9` scripts, `0` forbidden hooks)
  - Negative Control (`npm run test:handson:prove-failure -- --script=09`): **`4/4 PROVED_FAIL`** (`4.6314%`–`10.1646% >> 0.5%`, `webgl=OK (0)`)
  - Full Regression (`01`–`09`): **`46/46 PASS`** (`01`–`08` goldens **100% untouched & byte-identical**; `09-01..04` **`0.0000%` / `0 px`**)
  - Report: `docs/handson/reports/2026-11-27-wave-5-track-c-800c9fb.md`
- **Disjoint File Ownership Audit:** `git diff --name-only main..HEAD` touches strictly Track C's Owned Allowlist (`0` forbidden files, `0` headless packages, `0` shared state files, `0` `01-*`..`08-*` goldens).
