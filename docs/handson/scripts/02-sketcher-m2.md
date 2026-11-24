# Hands-On Script `02-sketcher-m2` — Milestone 2 2D Sketcher, Inline Dimensions, Extrude, Revolve & Undo/Redo

- **Script ID:** `02-sketcher-m2`
- **Executable Driver:** `packages/app/handson/scripts/02-sketcher-m2.handson.ts`
- **Golden Directory:** `docs/handson/goldens/02-sketcher-m2/`
- **Viewport:** `1280×720` (`deviceScaleFactor: 1`)
- **Input Rules (ADR `013` §6):** Real pointer moves/clicks/double-clicks (`steps: 12`) and keyboard input in headed Chromium only; `0` `window.__*` hooks, `0` synthetic Worker RPC bypasses. All sketch points and edge picks are derived strictly from visible viewport/SVG screen coordinates.

---

## Numbered Steps

### Step `02-01` — Enter Sketch on Origin `Top (XY)` Plane & Draw Rectangle
- **Action:** Delete starter `Box 1`, switch to `SKETCH` ribbon tab, click `New Sketch`, pick Origin `Top (XY)` plane in the Feature Tree, select `Rectangle` tool, and click two opposite corners on the orthographic sketch canvas using real pointer coordinates.
- **Expected On-Screen View:** Orthographic `Top` sketch overlay active with grid/axes, 4 lines forming a closed shaded rectangle, `H`/`V` constraint badges, `SKETCH` ribbon tools, and DOF badge showing `1` closed profile.
- **State Check:** `sketch-overlay[data-active="true"]`, `4` lines, `2` H + `2` V constraints, `1` closed profile, `webgl-status` = `OK (0)`.

### Step `02-02` — Apply & Edit Inline Dimensions via Double-Click + Keyboard (`40 × 25 mm`)
- **Action:** Select `Dimension` tool, click the visible horizontal bottom edge midpoint and type `30` + `Enter`, click the visible vertical right edge midpoint and type `25` + `Enter`, then **double-click** the `30` dimension label and edit it via keyboard to `40` + `Enter`.
- **Expected On-Screen View:** Resized rectangle on the orthographic `Top` sketch canvas with clean dimension extension lines and labels reading `40.00 mm` (width) and `25.00 mm` (height).
- **State Check:** `2` dimension labels (`40.0000` and `25.0000`), `1` closed profile, `webgl-status` = `OK (0)`.

### Step `02-03` — Finish Sketch & Extrude `40×25×15 mm` Solid
- **Action:** Click `Finish Sketch`, switch to `SOLID` ribbon tab, click `Extrude`, verify `Sketch 1` is selected, type `15` into depth via keyboard, click `OK`, and click `Fit All`.
- **Expected On-Screen View:** 3D Iso viewport showing the shaded `40×25×15 mm` solid block (`Extrude 1`) with crisp dark B-Rep edges; Feature Tree and Timeline display `Sketch 1` and `Extrude 1`.
- **State Check:** `tree-feature-feat-3` contains `Extrude 1`, volume readout = `15000.00 mm³`, `webgl-status` = `OK (0)`.

### Step `02-04` — Create Second Dimensioned Sketch on Origin `Front (XZ)` Plane
- **Action:** Open `SKETCH → New Sketch`, pick Origin `Front (XZ)` plane, select `Rectangle` tool, draw a closed rectangle strictly to the right of the vertical axis on screen, and apply `10 mm` width and `10 mm` height inline dimensions.
- **Expected On-Screen View:** Orthographic `Front` sketch overlay displaying `Extrude 1` in elevation alongside the new `10.00 × 10.00 mm` shaded rectangular profile offset to the right of the revolve axis.
- **State Check:** `sketch-overlay[data-active="true"]`, `1` closed profile, `2` dimension labels (`10.0000`), `webgl-status` = `OK (0)`.

### Step `02-05` — Finish Sketch 2 & Revolve `360°` Around Sketch Y Axis
- **Action:** Click `Finish Sketch`, switch to `SOLID` ribbon tab, click `Revolve`, select `axis:sketch-y`, type `360` into Angle, select `new` operation, click `OK`, snap ViewCube to `Iso`, and click `Fit All`.
- **Expected On-Screen View:** 3D Iso viewport displaying both the centered `40×25×15 mm` extruded block and the surrounding `360°` revolved rectangular torus ring (`Revolve 1`); Feature Tree & Timeline list `Sketch 1`, `Extrude 1`, `Sketch 2`, and `Revolve 1`.
- **State Check:** `tree-feature-feat-5` contains `Revolve 1`, volume readout strictly `> 15000.00 mm³`, `webgl-status` = `OK (0)`.

### Step `02-06` — Undo (`Ctrl+Z`), Redo (`Ctrl+Y`) & Top-Down Visual Check
- **Action:** Press `Ctrl+Z` (confirming `Revolve 1` is removed and volume returns to `15000.00 mm³`), press `Ctrl+Y` (confirming `Revolve 1` is restored with identical total volume), then click ViewCube `Top` and `Fit All`.
- **Expected On-Screen View:** Orthographic `Top` view showing the restored `360°` circular revolved ring concentrically framing the `40×25 mm` rectangular extruded block, with `Revolve 1` active in Feature Tree & Timeline.
- **State Check:** `tree-feature-feat-5` contains `Revolve 1`, volume matches `02-05` after Undo/Redo round-trip, `viewcube-orientation` = `top`, `webgl-status` = `OK (0)`.
