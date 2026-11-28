# Hands-On Visual Script `13`: Wave 9 Daily-Shop UX — 9-Tab Ribbon Workbench, Active B-Rep CAM & Shop Calibration Profile (`W9-RIBBON-UX-AND-V1-WIRE`)

- **Script ID:** `13-w9-daily-shop-ux`
- **Driver:** `packages/app/handson/scripts/13-w9-daily-shop-ux.handson.ts`
- **Goldens:** `docs/handson/goldens/13-w9-daily-shop-ux/13-01.png` .. `13-03.png`
- **Input Policy (ADR 013 §6):** 100% real pointer clicks, dropdown selection, and keyboard input on `1280×720` headed Chromium. Zero `window.__*` test hooks or internal API calls.

## Steps

| Step ID | Action | Expected On-Screen View | Observable State Check |
| :--- | :--- | :--- | :--- |
| **`13-01`** | Verify all 9 top-level workbench tabs (`SOLID`..`EXPORT`) fit within `1280 px` -> click `LEATHER` (`ribbon-tab-leather`) for 1-click auto-open -> click `Build Pattern` (`leather-build-btn`). | Top ribbon displays all 9 unclipped tabs with zero `M*` milestone strings; `SJ CAD STUDIO` opens directly on the `Leather` pane displaying a crisp multi-panel wallet flat pattern SVG. | All 9 `ribbon-tab-*` boxes `x + width <= 1280`, `studio-pane-leather` visible, `leather-svg-preview svg` count `> 0`, `0` console/page/WebGL errors. |
| **`13-02`** | Click `CAM` (`ribbon-tab-cam`) for 1-click auto-open -> select `T6: 6mm 3F Ball` (`endmill-ball-6mm`) and `3D Parallel (C-02)` -> enter `0.5` mm stepover -> click `Generate Toolpath` (`cam-generate-btn`). | 3D viewport renders dense `0.50 mm` cyan/amber 3D Parallel finishing passes directly across active `Box 1` B-Rep; `CAM WORKBENCH` shows `T6: 6mm 3F Ball`, zero demo-fallback badge, and exact `0.5` mm effective stepover. | `cam-panel` visible, `cam-toolpath-status[data-strategy="3d-parallel"][data-geometry-source="active-document"][data-effective-stepover-mm="0.5"]`, `0` console/page/WebGL errors. |
| **`13-03`** | Click `INSPECT` (`ribbon-tab-inspect`) -> click `Shop Calibration` (`inspect-open-calibration-btn`) -> switch global unit `mm -> in -> mm` -> set Test 5 `Mild Steel (CRS)` K-factor to `0.36`, check `Measured (Test 5)`, and click `Save Profile`. | `INSPECT` ribbon shows `Params (fx)`, `Surface QA`, `Shop Calibration`, and Mass & B-Rep readouts cleanly; `SHOP CALIBRATION PROFILE` drawer shows green `Test 5 Sheet Metal: owner-calibrated` badge while all other domains (`Test 1`–`4`, `Test 6 CNC`, `Horology`) remain honestly `reference-default`. | `calibration-panel` visible, unit labels sync `mm -> in -> mm`, `cal-badge-sheet-metal[data-source-tag="owner-calibrated"]`, `cal-badge-cnc[data-source-tag="reference-default"]`, `0` console/page/WebGL errors. |
