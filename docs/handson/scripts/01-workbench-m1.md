# Hands-On Script `01-workbench-m1` — Milestone 1 Workbench, Primitives, ViewCube, Undo/Redo, Units & STEP

- **Script ID:** `01-workbench-m1`
- **Executable Driver:** `packages/app/handson/scripts/01-workbench-m1.handson.ts`
- **Golden Directory:** `docs/handson/goldens/01-workbench-m1/`
- **Viewport:** `1280×720` (`deviceScaleFactor: 1`)
- **Input Rules (ADR `013` §6):** Real pointer moves/clicks/drags (`steps: 12`) and keyboard input in headed Chromium only; `0` `window.__*` hooks, `0` synthetic Worker RPC bypasses.

---

## Numbered Steps

### Step `01-01` — Workbench Ready State (Starter `Box 1`)
- **Action:** Open SJ Cad at `http://127.0.0.1:4173` and wait for WASM Worker initialization (`status-badge` = `ready`).
- **Expected On-Screen View:** Hybrid SolidWorks/Fusion 360 workbench shell with `SOLID` ribbon tab active, left FeatureManager Design Tree showing Origin planes (`Front`, `Top`, `Right`) and `Box 1`, bottom Timeline bar showing `Box 1 (1 feature)`, ViewCube in `Iso`, and shaded `Box 1` centered on the 3D grid with crisp dark edges.
- **State Check:** `status-badge` = `ready`, volume readout = `24000.00 mm³`, `webgl-status` = `OK (0)`, `0` console/page errors.

### Step `01-02` — Create `50×40×30 mm` Box via Ribbon + PropertyManager
- **Action:** Click delete on starter `Box 1`, click `SOLID → Box`, type `50`, `40`, `30` via keyboard into Width/Depth/Height inputs, click `OK`, and click `Fit All`.
- **Expected On-Screen View:** Single shaded `50×40×30 mm` rectangular solid (`Box 2`) framed in the 3D Iso viewport; Feature Tree and Timeline show `Box 2` (`1 feature`).
- **State Check:** `tree-feature-feat-2` contains `Box 2`, volume readout = `60000.00 mm³`, `webgl-status` = `OK (0)`.

### Step `01-03` — Create Cylinder (`R=12 mm, H=45 mm`) via Ribbon + PropertyManager
- **Action:** Click `SOLID → Cylinder`, type `12` into Radius and `45` into Height via keyboard, click `OK`, and click `Fit All`.
- **Expected On-Screen View:** Both `Box 2` (`50×40×30 mm`) and taller `Cylinder 1` (`R=12 mm, H=45 mm`) shaded with crisp B-Rep edges in Iso view; Feature Tree and Timeline show `Box 2` and `Cylinder 1` (`2 features`).
- **State Check:** `tree-feature-feat-3` contains `Cylinder 1`, volume readout = `80357.52 mm³` (`60000 + π·12²·45`), `webgl-status` = `OK (0)`.

### Step `01-04` — Real Pointer Orbit Drag & ViewCube `Front` Elevation Snap
- **Action:** Drag smoothly across the 3D viewport canvas with the primary pointer button to orbit the camera (confirming azimuth updates), then click ViewCube `Front` and `Fit All`.
- **Expected On-Screen View:** Orthographic `Front` elevation showing `Box 2` profile with `Cylinder 1` rising cleanly above it; ViewCube readout indicates `Front`.
- **State Check:** `viewcube-orientation` `data-preset="front"`, volume readout = `80357.52 mm³`, `webgl-status` = `OK (0)`.

### Step `01-05` — Keyboard `Undo` / `Redo` & Display Unit Toggle (`mm → in`)
- **Action:** Press `Ctrl+Z` (confirming `Cylinder 1` is removed and volume drops to `60000.00 mm³`), press `Ctrl+Y` (confirming `Cylinder 1` is restored at `80357.52 mm³`), snap ViewCube to `Iso`, and switch Display Unit dropdown from `mm` to `in`.
- **Expected On-Screen View:** Restored `Box 2` + `Cylinder 1` in `Iso` orientation with the viewport volume HUD displaying imperial cubic inches (`4.9037 in³`) and the top-bar unit selector set to `in`.
- **State Check:** `display-unit-select` = `in`, volume readout = `4.9037 in³`, `viewcube-orientation` = `iso`, `webgl-status` = `OK (0)`.

### Step `01-06` — Restore `mm` Units & Export ISO-10303-21 STEP
- **Action:** Switch Display Unit dropdown back to `mm` (confirming `80357.52 mm³`), click `EXPORT` ribbon tab, and click `Export STEP`.
- **Expected On-Screen View:** `EXPORT` ribbon panel active with green/valid STEP export status showing `ISO-10303-21 valid`, metric volume readout restored (`80357.52 mm³`), and both solids rendered cleanly in the 3D viewport.
- **State Check:** `step-status[data-step-valid="true"]` containing `ISO-10303-21 valid`, `display-unit-select` = `mm`, volume readout = `80357.52 mm³`, `webgl-status` = `OK (0)`.
