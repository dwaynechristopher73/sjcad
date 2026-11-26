# Hands-On Script `07-m4-studio-params-export` — M4-UI Parameters (`fx`), Timeline Reorder, Unroll/`Squish` Heatmap, Leathercraft Studio & Tier-1 Export

- **Script ID:** `07-m4-studio-params-export`
- **Executable Driver:** `packages/app/handson/scripts/07-m4-studio-params-export.handson.ts`
- **Golden Directory:** `docs/handson/goldens/07-m4-studio-params-export/`
- **Viewport:** `1280×720` (`deviceScaleFactor: 1`)
- **Input Rules (ADR `013` §6):** Real pointer moves/clicks (`steps: 12`) and keyboard input in headed Chromium only; `0` `window.__*` hooks, `0` synthetic Worker RPC bypasses.

---

## Numbered Steps

### Step `07-01` — Parameters (`fx`) Creation, Feature Bindings & Undo/Redo
- **Action:** Switch to `INSPECT` tab, open `Params (fx)` Studio drawer, create `W = 35 mm` and `H = W * 1.2`, bind `Box 1` `width = W` and `height = H`, verify 3D solid updates to `44100.00 mm³`, and verify `Ctrl+Z` / `Ctrl+Y` deterministic undo/redo.
- **Expected On-Screen View:** Workbench on `INSPECT` tab with `Params (fx)` Studio drawer open on the left of the viewport showing `W = 35 mm`, `H = 42 mm`, active `Box 1.width` / `Box 1.height` bindings, and resized `Box 1` (`35×30×42 mm`, `44100.00 mm³`) clearly framed in the 3D viewport.
- **State Check:** `param-val-W` = `35 mm`, `param-val-H` = `42 mm`, `viewport-volume-readout` = `44100.00 mm³`, `webgl-status` = `OK (0)`.

### Step `07-02` — Timeline Reorder (`REORDER_FEATURE`) & Dependency Violation Guard
- **Action:** Add `Cylinder 1` (`SOLID -> Cylinder -> OK`), reorder `Cylinder 1` before `Box 1` via the `Params (fx)` Timeline Reorder controls, add dependent `Mirror 1` targeting `Box 1`, then attempt moving `Mirror 1` to index `0` to trigger the non-crashing `DEPENDENCY_ORDER_VIOLATION` diagnostic alert.
- **Expected On-Screen View:** 3D viewport showing `Box 1`, `Cylinder 1`, and `Mirror 1`; Timeline showing `Cylinder 1` reordered to position 1; `DEPENDENCY_ORDER_VIOLATION` alert visibly reported in both the drawer alert and top document alert banner without corrupting feature order.
- **State Check:** First timeline chip is `timeline-chip-feat-2` (`Cylinder 1`), `studio-params-alert[data-error-code="DEPENDENCY_ORDER_VIOLATION"]` visible, `webgl-status` = `OK (0)`.

### Step `07-03` — `M4.2` Unroll / `Squish` 3D Strain Heatmap & `SquishBack` Preview
- **Action:** Dismiss the reorder alert banner, switch to the `Unroll` studio tab, select `Doubly-Curved Dome (Squish)` with `leather-vegtan` elasticity preset, and click `Run Unroll / Squish`.
- **Expected On-Screen View:** 3D viewport displaying the vibrant per-triangle vertex-colored dome strain heatmap (blue compression -> green zero -> amber/red stretch) with the bright yellow `SquishBack` 3D curve overlaid above the starter solids, while the `Unroll` drawer displays `lscm-arap`, edge/strain metrics, `Unmeasured (Zero-Fab)` `OR-13` hide badge, `SquishBack` round-trip telemetry, color legend, and scaled 2D flat-pattern SVG preview.
- **State Check:** `unroll-algo-badge` contains `lscm-arap`, `unroll-hide-badge[data-within-limits="unmeasured"]`, `unroll-squishback-val` contains `Inside: true`, `unroll-svg-preview svg` visible, `webgl-status` = `OK (0)`.

### Step `07-04` — `M4.3` Leathercraft Studio (`LG-2` Wallet, Horween Hide) & `L-04` Hide Nesting
- **Action:** Switch to the `Leather` studio tab, build `LG-2` Bifold Wallet on `Horween Veg-Retan Full-Grain` hide, and run deterministic `L-04` Hide Nesting with scar exclusion zones enabled and `Locked 0°` grain lock.
- **Expected On-Screen View:** `Leather` studio drawer displaying Horween hide metadata, built wallet summary, `L-04` utilization & `PASS (0 overlap)` Clipper2 audit badges, and crisp 2D nested hide SVG layout showing the irregular hide outline, red dashed scar exclusion polygons, yellow `+X` grain direction arrow, and nested wallet panels.
- **State Check:** `nesting-verify-badge[data-valid="true"]`, `nesting-placed-val` contains `2 scars`, `leather-svg-preview svg` visible, `webgl-status` = `OK (0)`.

### Step `07-05` — Tier-1 Production Export (LightBurn SVG, DXF `AC1015`, Clicker-Die Zero-Kerf `OR-02`/`OR-11` & Tiled Belt)
- **Action:** Switch to `Tier-1 Export` studio tab and execute 1:1 LightBurn SVG export, DXF `AC1015` export + `auditDxf`, Clicker-Die zero-kerf DXF export with blank tonnage factor (`unknown_factor` Zero-Fabrication proof against `Shop 20-Ton` & `Herman Schwabe 40-Ton`), and `1016 × 610 mm` Tiled Belt export.
- **Expected On-Screen View:** `Tier-1 Export` drawer showing green `SVG PASS`, `DXF AC1015: auditDxf PASS (0 err)`, Clicker-Die `Kerf: 0.00 mm` with exact rule length (`mm` & `in`), honest `unknown_factor` Zero-Fabrication notice + `Herman Schwabe 40-Ton` press fleet, and `Tiled PASS` on `1016×610 mm` bed.
- **State Check:** `tier1-svg-status[data-state="valid"]`, `tier1-dxf-status[data-state="valid"]`, `tier1-clicker-status[data-tonnage-status="unknown_factor"]`, `tier1-tiled-status[data-state="valid"]`, `webgl-status` = `OK (0)`, `0` console/page errors.
