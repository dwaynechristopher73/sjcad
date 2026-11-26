# Hands-On Script `06-sketcher-m3-4a` — M3.4a Advanced Sketcher UI, 3D-Edge Project, Vector Text & 3D Extrude

- **Script ID:** `06-sketcher-m3-4a`
- **Executable Driver:** `packages/app/handson/scripts/06-sketcher-m3-4a.handson.ts`
- **Golden Directory:** `docs/handson/goldens/06-sketcher-m3-4a/`
- **Viewport:** `1280×720` (`deviceScaleFactor: 1`)
- **Input Rules (ADR `013` §6):** Real pointer moves/clicks (`steps: 12`) and keyboard input in headed Chromium only; `0` `window.__*` hooks, `0` synthetic Worker RPC bypasses. All sketch points and entity picks are derived strictly from visible viewport/SVG screen coordinates.

---

## Numbered Steps

### Step `06-01` — Enter Top (XY) Sketch, Open Advanced Tools & Project 3D Box 1 Edges
- **Action:** Switch to `SKETCH` ribbon tab, click `New Sketch`, pick Origin `Top (XY)` plane, open the collapsed `More ▾` Advanced Sketch Tools popover (`sketch-advanced-tools-btn`), and click `Project 3D` (`sketch-tool-project`) on starter `Box 1`.
- **Expected On-Screen View:** Orthographic `Top` sketch canvas with the 4 projected horizontal boundary lines of `Box 1` forming a closed shaded profile, the non-crashing `sketch-status-toast` warning reporting skipped perpendicular vertical edges, and the floating `ADVANCED SKETCH TOOLS (M3.4a)` popover open cleanly without obstructing the origin.
- **State Check:** `sketch-overlay[data-active="true"]`, `4` projected lines (`sketch-entity-proj-*`), `sketch-status-toast` visible with `Projected`, `webgl-status` = `OK (0)`.

### Step `06-02` — Create Ellipse, Straight Slot & 6-Sided Regular Polygon via Real Pointer Clicks
- **Action:** Using the Advanced Sketch Tools popover, interactively draw a 3-click `Ellipse` upper-left of origin, a 3-click `Straight Slot` lower-left of origin, and a 2-click 6-sided `Regular Polygon` upper-right of origin using real canvas pointer moves and clicks.
- **Expected On-Screen View:** Orthographic `Top` sketch showing the projected `Box 1` rectangle plus 3 new shaded closed profiles: a smooth `<ellipse>`, a tangent-capped stadium slot with construction centerline, and a 6-sided regular hexagon with its inscribed construction circle.
- **State Check:** `1` ellipse (`sketch-entity-ellipse-*`), `5` straight-slot entities (`sketch-entity-slot-*`), `7` regular-polygon entities (`sketch-entity-poly-*`), `>= 4` closed profiles, `webgl-status` = `OK (0)`.

### Step `06-03` — Apply Corner Fillet, Offset, Mirror & Symmetric/Collinear Constraints
- **Action:** Draw a rectangle in the lower-right quadrant, select two adjacent edges with `Shift+Click`, open `More ▾` and apply a `R = 4 mm` corner `Fillet`, apply `Offset` (`4 mm`) to an edge, draw a vertical construction mirror axis, select an edge + construction line and click `Mirror` (auto-attaching `⇄` `symmetric` constraints), then select two lines and apply `═` `Collinear`.
- **Expected On-Screen View:** Orthographic `Top` sketch displaying the rounded corner fillet arc, offset segment, mirrored segment across the dashed construction axis, and crisp SVG `⇄` (`symmetric`) and `═` (`collinear`) constraint glyphs alongside the existing M3.4a profiles.
- **State Check:** `>= 1` fillet arc (`sketch-entity-fillet-*`), `>= 1` offset entity (`sketch-entity-offset-*`), `>= 1` `symmetric` constraint (`sketch-constraint-c-sym-*` or `mirror-*`), `>= 1` `collinear` constraint (`sketch-constraint-c-coll-*`), `webgl-status` = `OK (0)`.

### Step `06-04` — Verify Zero-Height Text Diagnostic Guard & Insert Vector Outline Text (`"SJ"`)
- **Action:** Open `More ▾`, enter height `0` and click `Add Text` to verify the non-crashing error toast guard (`sketch-status-toast[data-kind="error"]`), then enter `"SJ"`, height `12 mm`, origin `X = -4`, `Y = -34`, mode `Outline`, click `Add Text`, and close the popover.
- **Expected On-Screen View:** Orthographic `Top` sketch displaying clean closed-outline vector `"SJ"` letter contours below `Box 1` with shaded profile fills ready for 3D extrusion, plus info toast confirming `"SJ"` insertion.
- **State Check:** `>= 8` text entities (`sketch-entity-text-*`), `sketch-status-toast[data-kind="info"]`, `webgl-status` = `OK (0)`.

### Step `06-05` — Finish Sketch & Extrude Combined M3.4a Profiles (`5 mm` Solid)
- **Action:** Click `Finish` (`sketch-finish-btn`), switch to `SOLID` tab, open `Extrude`, select `new` operation with blind depth `5 mm`, click `OK`, snap ViewCube to `Iso`, and click `Fit All`.
- **Expected On-Screen View:** 3D Iso viewport displaying starter `Box 1` together with the newly extruded 3D solids from the M3.4a sketch (extruded ellipse, stadium slot, hexagon prism, filleted shape, and embossed `"SJ"` lettering), with `Sketch 1` and `Extrude 1` in the Feature Tree & Timeline.
- **State Check:** `tree-feature-feat-3` contains `Extrude 1`, total visible volume strictly `> 25000.00 mm³`, `webgl-status` = `OK (0)`, `0` console/page errors.
