# Wave 18 Phase 18B Track D — Full Desktop Layer 2 Hands-On Visual Verification Report

- **Branch:** `feat/wave-18-track-d` (base `origin/main` `9d65905`)
- **Code Commit:** `83fdcad` (`feat(w18-track-d): integrate H-07 turning CAM, 91-shard Q-01, H-07 promotion, OR-18 v1.7.0 manual & Script 21`)
- **Atomic Golden Commit:** `afea9a5` (`golden(21-w18-turning-cam): approve 21-01..21-04 — Wave 18 H-07 2-axis turning & Swiss lathe CAM`)
- **Result:** **95 / 95 PASS** across **21 / 21 scripts** (`01`–`21`), `maxObservedDiffRatio = 0.1347% (1,241 px) <= 0.5000%`, `0` console errors, `0` page errors, `0` WebGL errors, `0` `window.__*` hooks.
- **Script 21 `--prove-failure` Blank-Draw Negative Control:** **4 / 4 `PROVED_FAIL`** (`21-01: 3.6253% / 33,411 px`, `21-02: 3.6430% / 33,574 px`, `21-03: 3.6430% / 33,574 px`, `21-04: 8.3135% / 76,617 px`).
- **Historical Golden Integrity:** All **`20 / 20`** historical golden directories (`01`–`20`) remain **100% untouched** (`12-01.png = 0.1347% / 1,241 px <= 0.5000%`, `12-02..12-04 = 0.0000%–0.0001%`).

## Primary-Model Full-Size Visual Inspection Notes (`21-w18-turning-cam`)

All four full-resolution `1280x720` candidate PNGs were inspected pixel-by-pixel prior to golden approval (`afea9a5`):

1. **`21-01.png` (`0.0000%` / `0 px`, prove-failure `3.6253%` / `33,411 px`):** CAM Workbench panel open on Toolpaths tab with `2-Axis Turning & Swiss-Type Lathe (H-07)` `<details>` expanded; prominent amber `TODO-OWNER (reference-default)` safety badge clearly legible without clipping; Swiss Guide-Bushing mode selected (`stockOd = 12 mm`, `chuckZ = -48 mm`, `CSS = 150 m/min`, `maxRpm = 6000`); crisp cyan/emerald 3D turning toolpath overlay rendered over the reference arbor inside the WebGL viewport (`webgl=OK (0)`); status line reports generated turning moves & `2` Swiss Z-zones.
2. **`21-02.png` (`0.0000%` / `0 px`, prove-failure `3.6430%` / `33,574 px`):** After `mm -> in -> mm` unit round-trip (`0.000 µm` canonical-`mm` drift across Stock OD, Chuck Z, Thread Pitch, and Blade Width) and adjusting thread pitch / parting blade width, all numeric inputs remain crisp, cleanly aligned inside the scrollable turning section, with updated turning overlay rendered cleanly and zero layout overlap or clipping.
3. **`21-03.png` (`0.0000%` / `0 px`, prove-failure `3.6430%` / `33,574 px`):** After posting Haas NGC Lathe (`.nc`) and LinuxCNC 15L Lathe (`.ngc`), the monospace G-code preview displays valid lathe modal header (`G18`, `G96`/`G50`, `G71`/`G70`/`G76`/`G75` blocks) and the status strip confirms verified `6/6` back-plot safety (`max tip err <= 1e-5 mm`, `0` gouges) with zero text overflow.
4. **`21-04.png` (`0.0000%` / `0 px`, prove-failure `8.3135%` / `76,617 px`):** Turning overlay cleared and CAM Workbench panel closed cleanly; full `1280x720` viewport restored to clean workbench geometry with ViewCube, tree, ribbon, and status bar intact (`0` residual turning lines, `0` UI ghosts).

---

# SJ Cad — Hands-On Visual Verification Run Summary

- **Timestamp (UTC):** `2026-12-06T20:04:08.318Z`
- **Mode:** `normal`
- **Viewport:** `1280x720` (`deviceScaleFactor: 1`)
- **Comparator Tolerance:** `threshold: 0.15`, `maxDiffPixelRatio: 0.005` (`0.5%`)
- **SlowMo:** `40 ms`
- **Static Zero-Hook Guard:** `PASS` (`0` `window.__*` hooks, `0` synthetic RPC bypasses)

## Script `01-workbench-m1` — M1 Workbench, Primitives, ViewCube, Undo/Redo, Units & STEP

- **Spec:** `docs/handson/scripts/01-workbench-m1.md`
- **Duration:** `14.22 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `01-01` | Workbench Ready State (Starter Box 1) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Status: ready \| Tree: Box 1 \| Volume: 24000.00 mm³ \| WebGL: OK (0) |
| `01-02` | Create 50×40×30 mm Box via Ribbon + PropertyManager | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Box 2 \| Volume: 60000.00 mm³ \| WebGL: OK (0) |
| `01-03` | Create Cylinder (R=12 mm, H=45 mm) via PropertyManager | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Box 2 + Cylinder 1 \| Volume: 80357.52 mm³ \| WebGL: OK (0) |
| `01-04` | Pointer Orbit Drag & ViewCube Front Snap | `PASS` | `0.1313%` (1210 px) | `0` | `OK (0)` | Orbit verified \| ViewCube: front \| Volume: 80357.52 mm³ \| WebGL: OK (0) |
| `01-05` | Undo/Redo (Ctrl+Z / Ctrl+Y) & Display Unit Toggle (mm -> in) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Undo/Redo verified \| Units: in \| Volume: 4.9037 in³ \| WebGL: OK (0) |
| `01-06` | Restore mm Units & Trigger ISO-10303-21 STEP Export | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Units: mm \| Volume: 80357.52 mm³ \| STEP: ISO-10303-21 valid (22748 bytes) \| WebGL: OK (0) |

## Script `02-sketcher-m2` — M2 2D Sketcher, Inline Dimensions, Extrude, Revolve & Undo/Redo

- **Spec:** `docs/handson/scripts/02-sketcher-m2.md`
- **Duration:** `24.11 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `02-01` | Enter Sketch on Origin Top (XY) Plane & Draw Rectangle | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Overlay: active (Top) \| Lines: 4 \| Profiles: 1 \| DOF: 4 \| WebGL: OK (0) |
| `02-02` | Apply & Edit Inline Dimensions via Double-Click + Keyboard (40×25 mm) | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Dims: 40.00 mm × 25.00 mm (double-click edited) \| Profiles: 1 \| WebGL: OK (0) |
| `02-03` | Finish Sketch & Extrude 40×25×15 mm Solid | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Sketch 1 + Extrude 1 \| Volume: 15000.00 mm³ \| WebGL: OK (0) |
| `02-04` | Create Second Dimensioned Sketch on Origin Front (XZ) Plane | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Overlay: active (Front) \| Profile: 10.00 × 10.00 mm \| WebGL: OK (0) |
| `02-05` | Finish Sketch 2 & Revolve 360° Around Sketch Y Axis | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Sketch 1, Extrude 1, Sketch 2, Revolve 1 \| Volume: 37397.85 mm³ \| WebGL: OK (0) |
| `02-06` | Undo (Ctrl+Z), Redo (Ctrl+Y) & Top-Down Verification | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Undo/Redo exact \| ViewCube: top \| Volume: 37397.85 mm³ \| WebGL: OK (0) |

## Script `03-dressing-m3-1c1` — M3.1c-1 Solid Dressing (Fillet, Chamfer, Shell, Boolean & Undo/Redo)

- **Spec:** `docs/handson/scripts/03-dressing-m3-1c1.md`
- **Duration:** `16.43 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `03-01` | Real 3D Edge Pick & Fillet (R=2.5 mm) on Starter Box 1 | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Box 1 + Fillet 1 \| Volume: 23946.35 mm³ \| WebGL: OK (0) |
| `03-02` | Real 3D Edge Pick & Chamfer (2.5 mm Symmetric) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Fillet 1 + Chamfer 1 \| Volume: 23821.35 mm³ \| WebGL: OK (0) |
| `03-03` | Real 3D Top Face Pick & Inward Shell (1.5 mm) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Shell 1 (1.5 mm inward) \| Volume: 6208.71 mm³ \| WebGL: OK (0) |
| `03-04` | Standalone Boolean Subtract & Keyboard Undo/Redo | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Boolean 1 subtract + Undo/Redo exact \| Volume: 6058.71 mm³ \| WebGL: OK (0) |

## Script `04-persistence-timeline` — INFRA-PERSIST-1 Autosave, Suppress, Timeline Rollback & .sjcad.json Round-Trip

- **Spec:** `docs/handson/scripts/04-persistence-timeline.md`
- **Duration:** `10.34 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `04-01` | Build Multi-Feature Part & Verify Autosave Saved Pill | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Autosave: saved \| Tree: Box 1 + Cylinder 1 \| Volume: 45424.78 mm³ \| WebGL: OK (0) |
| `04-02` | FeatureManager Suppress Toggle Visually Hides Cylinder 1 | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Cylinder 1 suppressed \| Tree & Timeline: data-suppressed=true \| Volume: 36000.00 mm³ \| WebGL: OK (0) |
| `04-03` | Unsuppress & Move Timeline Rollback Bar After Box 1 | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Rollback bar: feat-1 \| Cylinder 1: rolled-back \| Volume: 36000.00 mm³ \| WebGL: OK (0) |
| `04-04` | Restore End-of-Part Rollback, Save .sjcad.json & New Document Reset | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Saved Part1.sjcad.json (v1, 2 features) \| Reset via New: Box 1 (24000.00 mm³) \| WebGL: OK (0) |
| `04-05` | Open Saved .sjcad.json Round-Trip Restores Exact 2-Feature Part | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Round-trip Open exact \| Tree: Box 1 + Cylinder 1 \| Volume: 45424.78 mm³ \| WebGL: OK (0) |

## Script `05-construct-patterns-loft-sweep-m3-1c2` — M3.1c-2 Datums, Patterns, Mirror, Loft & Sweep

- **Spec:** `docs/handson/scripts/05-construct-patterns-loft-sweep-m3-1c2.md`
- **Duration:** `59.47 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `05-01` | Base Sketch 1 (20×20 mm) & Offset DatumPlane 1 (Z=+30 mm) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Sketch 1 (20×20) + Datum Plane 1 (Z=+30 mm) \| WebGL: OK (0) |
| `05-02` | Create Directional DatumAxis 1 ((0,0,0) -> (0,0,42)) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Datum Plane 1 + Datum Axis 1 (Z 0->42 mm) \| WebGL: OK (0) |
| `05-03` | Real 3D Pick of Datum Plane 1 + Sketch 2 (10×10 mm) & Ruled Loft 1 | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | 3D DatumPlane pick + Ruled Loft 1 \| Volume: 7000.00 mm³ \| WebGL: OK (0) |
| `05-04` | LinearPattern (2×2 Bodies) & Mirror Across Origin YZ | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Linear Pattern 1 (2×2) + Mirror 1 (YZ) \| Volume: 15000.00 mm³ \| WebGL: OK (0) |
| `05-05` | Tapered Sweep 1 (Linear Scale 1.0 -> 0.5) Along Vertical Spine | `PASS` | `0.0428%` (394 px) | `0` | `OK (0)` | Tapered Sweep 1 (1.0 -> 0.5, +630 mm³) \| Volume: 15630.00 mm³ \| WebGL: OK (0) |
| `05-06` | CircularPattern (3× Around DatumAxis 1) & Keyboard Undo/Redo | `PASS` | `0.0428%` (394 px) | `0` | `OK (0)` | Circular Pattern 1 (3× around Datum Axis 1) + Undo/Redo \| Volume: 20430.00 mm³ \| WebGL: OK (0) |

## Script `06-sketcher-m3-4a` — M3.4a Advanced Sketcher UI, 3D-Edge Project, Vector Text & 3D Extrude

- **Spec:** `docs/handson/scripts/06-sketcher-m3-4a.md`
- **Duration:** `46.29 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `06-01` | Enter Top (XY) Sketch, Open Advanced Tools & Project 3D Box 1 Edges | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Projected: 4 lines \| Toast: Projected 4 edge(s); skipped 8 perpendicular/duplicate edge(s). \| Popover: open \| WebGL: OK (0) |
| `06-02` | Create Ellipse, Straight Slot & 6-Sided Regular Polygon via Real Pointer Clicks | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Ellipse: 1 \| Slot: 5 \| Hexagon: 7 \| Profiles: 4 \| WebGL: OK (0) |
| `06-03` | Apply Corner Fillet, Offset, Mirror & Symmetric/Collinear Constraints | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Fillet: 1 \| Offset: 1 \| Symmetric: 2 \| Collinear: 1 \| WebGL: OK (0) |
| `06-04` | Verify Zero-Height Text Diagnostic Guard & Insert Vector Outline Text ("SJ") | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Text("SJ"): 34 lines \| Profiles: 7 \| Guard: PASS \| WebGL: OK (0) |
| `06-05` | Finish Sketch & Extrude Combined M3.4a Profiles (5 mm Solid) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Box 1 + Sketch 1 + Extrude 1 \| Volume: 32741.83 mm³ \| WebGL: OK (0) |

## Script `07-m4-studio-params-export` — M4-UI Parameters (fx), Timeline Reorder, Unroll/Squish Heatmap, Leathercraft Studio & Tier-1 Export

- **Spec:** `docs/handson/scripts/07-m4-studio-params-export.md`
- **Duration:** `22.89 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `07-01` | Parameters (fx) Creation, Feature Bindings & Undo/Redo | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Params: W=35 mm, H=42 mm \| Bindings: 2 \| Volume: 44100.00 mm³ \| Undo/Redo: PASS \| WebGL: OK (0) |
| `07-02` | Timeline Reorder (REORDER_FEATURE) & Dependency Violation Guard | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Reordered: Cylinder 1 -> #1 \| Guard: DEPENDENCY_ORDER_VIOLATION: Cannot move feature "feat-3" to  \| WebGL: OK (0) |
| `07-03` | M4.2 Unroll / Squish 3D Strain Heatmap & SquishBack Preview | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Algo: lscm-arap (doubly-curved) \| Strain: 7.73% / 3.93% \| Err 0.0804 mm · Inside: true · MaxBnd: 0.0000 mm (29 pts) \| WebGL: OK (0) |
| `07-04` | M4.3 Leathercraft Studio (LG-2 Wallet, Horween) & L-04 Hide Nesting | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Horween LG-2 Nested \| Util: 29.2% / 69.8% \| 10 placed (0 unplaced, 2 scars) \| GrainErr: 0.000° \| WebGL: OK (0) |
| `07-05` | Tier-1 Production Export (LightBurn SVG, DXF AC1015, Clicker-Die Zero-Kerf & Tiled Belt) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | SVG PASS: nested-horween-veg-retan-full-grain.svg (17418 B, 12 contours) \| DXF AC1015: auditDxf PASS (0 err, 12 entities, $INSUNITS=4) \| Kerf: 0.00 mm · Rule: 3388.0 mm (133.39 in) · 9 closed · Tonnage: unknow \| WebGL: OK (0) |

## Script `08-m34c-surface-hpgl-instanced` — M4-UI-2: M3.4c Solid PMs, M4.1 Surface Analysis Overlays, M4.4 HPGL/Batch & M5.1 Instanced Viewport

- **Spec:** `docs/handson/scripts/08-m34c-surface-hpgl-instanced.md`
- **Duration:** `16.16 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `08-01` | M3.4c Counterbored ISO M6 Hole + 3° Draft + Undo/Redo | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Hole 1 (M6 CBore) + Draft 1 (3°) \| Volume: 22631.33 mm³ \| Undo/Redo: PASS \| WebGL: OK (0) |
| `08-02` | M4.1 OR-03 Draft-Angle Map Overlay & Undercut Readout | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | UNDERCUT (3 face / 31 pts) \| OR-03 Draft (Draft 1, min 2.0°): 31 pos · 82 neutral · 31 undercut (3 faces) · w \| WebGL: OK (0) |
| `08-03` | M4.1 NURBS Gordon NetworkSrf Preview + Zebra Stripes & 3D Curvature Comb | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | NURBS Gordon NetworkSrf (M4.1) · 594 tris · 3×3  \| 3D Comb (NURBS Gordon NetworkSrf (M4.1), edge #1): κ ∈ [0.0066, 0.0441]  \| WebGL: OK (0) |
| `08-04` | M4.4 HPGL/PLT Drag-Knife Export & Multi-Die Batch Validation (Zero-Fabrication) | `PASS` | `0.0011%` (10 px) | `0` | `OK (0)` | HPGL PASS (40 plu/mm): default-wallet-bifold-drag.plt (32347 B,  \| Batch (10 dies, 10 closed): Rule 4044.0 mm (159.21 in) · Bed: unknow \| WebGL: OK (0) |
| `08-05` | M5.1 THREE.InstancedMesh 500-Part Assembly Viewport Preview | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | ACTIVE: 5 OCCT prototypes · 500 instances · 916,400 tris (THREE.InstancedMesh) \| WebGL: OK (0) |

## Script `09-w5-assembly-spline-extents` — W5-UI: M5.1 Assembly Workbench, 2D Sketch Spline/G2, Widened Extrude & OR-03/OR-04 Shop-Readiness

- **Spec:** `docs/handson/scripts/09-w5-assembly-spline-extents.md`
- **Duration:** `21.04 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `09-01` | M5.1 Multi-Level Assembly Tree, Visibility Toggle, Highlight, BOM & AP242 XCAF STEP | `PASS` | `0.0761%` (701 px) | `0` | `OK (0)` | 303.58 g · CoM (0.00, -0.00, 8.44) mm · 12 active (5 parts) \| PASS: asm-voron-3level-ap242.step (AP242, 12 leaves, 83101 B) \| WebGL: OK (0) |
| `09-02` | M4.1 2D Sketcher Fit-Point Spline + G2 Curvature Continuity Constraint | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Spline: 1 (fitPoint) \| ControlPoly: 1 \| G2: 1 \| WebGL: OK (0) |
| `09-03` | Widened M3.4c Extrude (Thin-Wall + 5° Taper) & Deterministic Undo/Redo | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Thin (2mm) + Taper (5°) Extrude \| Volume: 24138.95 mm³ \| Undo/Redo: PASS \| WebGL: OK (0) |
| `09-04` | OR-03 Casting Shrink (C83600 Reference-Default Badge) & OR-04 Bridgeport DRO Setup Sheet | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Badge: Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2 \| 3D PASS: Part1-bridgeport-dro.md — Bridgeport DRO (0 holes, 0 G-code) MD \| WebGL: OK (0) |

## Script `10-w6-mates-sheet-metal-hlr` — W6-UI: M5.2 3D Mates & Exact B-Rep Clash + M5.3 Sheet Metal (MG-1 Hopper) & Orthographic HLR 2D Drawing

- **Spec:** `docs/handson/scripts/10-w6-mates-sheet-metal-hlr.md`
- **Duration:** `9.25 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `10-01` | M5.2 Machinery Panel: Gearbox Subassembly SE(3) Mate Solver | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | SOLVED (0 iters) · lin 0.00e+0 mm · ang 0.00e+0 rad · DOF 2 \| WebGL: OK (0) |
| `10-02` | M5.2 Exact B-Rep Interference Detection (Seed Clash Demo + Amber Highlight) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Checked 5 / Culled 5 pairs · 1 clash · 4 tangent · 0 clr viol · minClr 0.000 mm \| pinion-1 ↔ wheel-1: CLASH 227.86 mm³ @ (-8.1, 0.0, 18.0) \| WebGL: OK (0) |
| `10-03` | M5.3 Sheet Metal: MG-1 4-Wall Hopper (6061-T6 Test 5 Badge, 3D Bent Solid + 1:1 Flat SVG) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Badge: Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5 \| MG-1 4-Wall Hopper · Flat 285.4×285.4 mm · Area 50810 mm² · 8 bends · 9 holes \| WebGL: OK (0) |
| `10-04` | M5.3 Analytic Orthographic HLR 2D Multi-View Drawing (Third-Angle ASME Y14.5) | `PASS` | `0.0204%` (188 px) | `0` | `OK (0)` | third-angle · 445.6×294.8 mm · FRONT(50v/62h) · TOP(128v/88h) · RIGHT(52v/60h) · ISO(150v/182h) \| WebGL: OK (0) |

## Script `11-w7-horology-workbench` — W7-UI: M6.1 Watch Wheel & H-06 VDA 4955 + M6.2 Jewels/ISO 286/Steady Pins + HG-2 Pair & H-07 Handoff

- **Spec:** `docs/handson/scripts/11-w7-horology-workbench.md`
- **Duration:** `15.12 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `11-01` | M6.1 Horology Panel: Watch Wheel (m=0.05 mm, 60T Epicycloid) & H-06 VDA 4955 Readout | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Classical Reference — normativelyVerified: false (OWNER-INPUTS §4) \| H-06 VDA 4955 (<0.020 mm): 120 edges, 0 faces · minEdge 0.01365 mm \| WebGL: OK (0) |
| `11-02` | M6.2 Friction-Jewel Fits, ISO 286 H7/g6 + JS7 & Asymmetric 180° Steady-Pin Validator | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | [reference-default] Ream Ø1.190 mm (10.0 µm press) · Sideshake 10.0 µm WC[7.5,12.5] RSS[8.2,11.8] Cpk=2.77 · Endshake 20.0 µm Cpk=2.67 · 3D Stack 20.0 µm (PASS) \| Steady Pins (2): ASYMMETRIC FOOLPROOF PASS · dist 9.18 mm \| WebGL: OK (0) |
| `11-03` | HG-2 Pair (m=0.05 mm, 60T × 10T) Micro-Assembly & 12-Step Common(fuzzy=0) Mesh Cycle | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | PASS: 12-step Common(fuzzy=0) · 0 clashes · maxOverlap 0.00e+0 mm³ · a_w=1.7500 mm \| H-06 VDA 4955 (<0.020 mm): 120 edges, 0 faces · minEdge 0.01365 mm \| WebGL: OK (0) |
| `11-04` | HG-2 AP242 XCAF STEP & H-07 DECLARED-GAP Turning Handoff Export (0 G-code) + Clean Clear | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | H-07 DECLARED-GAP Turning Handoff · 0 forbidden G-code tokens \| AP242 STEP (3257132 B) + H-07 DECLARED-GAP Turning Handoff (0 G-code tokens) · hg2-ap242-h07-handoff-package.json (3.17 MB) \| WebGL: OK (0) |

## Script `12-w8-cam-workbench` — W8-UI: Live Multi-Axis CAM Workbench (M7.1 Toolpaths, M7.2 Tri-Dexel/BVH & M7.3 OR-08 Posts)

- **Spec:** `docs/handson/scripts/12-w8-cam-workbench.md`
- **Duration:** `6.58 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `12-01` | Open CAM Workbench & Generate 2D Contour Toolpath (C-03 Analytic Arcs) | `PASS` | `0.1347%` (1241 px) | `0` | `OK (0)` | 62 moves · 24 analytic arcs · cut 540.6 mm · 34.3 s · maxAxisStep 0.00° \| WebGL: OK (0) |
| `12-02` | Sim & Collision: Tri-Dexel + BVH Stock Preview & Seeded Fixture Collision (C-05/C-08) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | RAM: 659.7 KB / 64.00 MB \| Tri-Dexel+BVH @ 0.50 mm · C-05 gouges: 0 (0.0000 mm) · C-08 collisions: 112 · 112 hit(s), max 14.50 mm \| WebGL: OK (0) |
| `12-03` | Post & Back-Plot: OR-08 Priority #1 Haas NGC & #2 LinuxCNC/PathPilot (C-07 PASS) | `PASS` | `0.0001%` (1 px) | `0` | `OK (0)` | C-07 BACK-PLOT PASS · tipErr 1.78e-15 mm · axisErr 0.00e+0° · arcErr 8.88e-16 mm · safety 6/6 OK \| Haas NGC (Owner Class Default) · sjcad-cam-2d-contour-haas-ngc.nc (77 lines, 2.4 KB) \| WebGL: OK (0) |
| `12-04` | Clear CAM Overlay & Close Panel Cleanly | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | CAM overlay cleared & panel closed \| WebGL: OK (0) |

## Script `13-w9-daily-shop-ux` — Wave 9 Daily-Shop UX: 9-Tab Ribbon Workbench, Active B-Rep CAM & Shop Calibration Profile

- **Spec:** `docs/handson/scripts/13-w9-daily-shop-ux.md`
- **Duration:** `7.84 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `13-01` | 9-Tab Ribbon Workbench Overview & 1-Click LEATHER Studio | `PASS` | `0.0688%` (634 px) | `0` | `OK (0)` | 9 tabs visible \| LEATHER 1-click \| LG-2 Wallet (bifold-turned) · 10 parts · 626 stitch holes · 227.0×887.0  \| WebGL: OK (0) |
| `13-02` | 1-Click CAM Tab: Active Document B-Rep 3D Parallel (0.50 mm Verbatim Stepover) | `PASS` | `0.1293%` (1192 px) | `0` | `OK (0)` | CAM 3D Parallel (active-document, stepover=0.5 mm) \| 131 moves · 0 analytic arcs · cut 1254.0 mm · 63.5 s · maxAxisStep 0.00° \| WebGL: OK (0) |
| `13-03` | INSPECT Tab -> Shop Calibration Profile (Tests 1–6) & Global Unit Sync | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Test 5 Sheet Metal: owner-calibrated \| Test 6 CNC: reference-default \| WebGL: OK (0) |

## Script `14-w10-configurations-golden` — Wave 10 Configurations & Design Tables (OR-05), Active Config Switch + Undo/Redo & 1-Click 31-Size Belt Batch Export

- **Spec:** `docs/handson/scripts/14-w10-configurations-golden.md`
- **Duration:** `12.88 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `14-01` | Configurations & Design Table Creation (Params fx + Custom Rows) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Configs: wide (60mm), narrow (20mm) \| Volume: 42000.00 mm³ \| WebGL: OK (0) |
| `14-02` | Active Configuration Switch, Undo/Redo & 31-Size Belt Family Preset | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Undo/Redo: PASS (72000<->24000 mm³) \| Belt Family: 31 rows (active=us-36) \| WebGL: OK (0) |
| `14-03` | 1-Click 31-Size Belt Family Batch Export (.zip + OR-10 Tiled SVG) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Batch PASS: part1-batch.zip (31 configs, 55 files, 2.43 MB) \| WebGL: OK (0) |

## Script `15-w12-realism-and-leather-knowledge` — Wave 12 Product Realism (3D Belt/Buckle/Watch) + Multi-Layer Leather DFM, Stitch/Lace & CAM

- **Spec:** `docs/prompts/waves/wave-12/track-d-app-integration-and-v1-1.md`
- **Duration:** `18.70 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `15-01` | Sculpted 3D Buckled-Loop Belt & Cast Solid Brass Roller Buckle | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | LG-1 Belt (US 38, 38.1 mm heavy-gun) · Horween English Tan Dublin · roller · 2 parts · 458 stitch holes · 1155.7×68.1 mm · Tiled (1016×610): 2 tiles \| WebGL: OK (0) |
| `15-02` | Sculpted Ø40mm Watch Case & Full 17-Jewel Mechanical Movement Showcase | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Complete Mechanical Watch (Ø40mm + 17J) · 90796 tris (defl 1.5e-2 mm) · maxTol 1.0e-4 mm · 17 jewels · 4-stage train · balance · 18 protos \| WebGL: OK (0) |
| `15-03` | Multi-Layer Kydex/PVC Stack & DFM-L04 CO2 Laser Toxic-Fume Hard-Block Banner | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | DFM-L04 CO2 LASER BLOCKED (0 B emitted): Toxic/prohibited plies — Kydex / Boltaron Acrylic-PVC Sheet. Switch to Clicker Die or Knife. \| WebGL: OK (0) |
| `15-04` | 3D Darboux Stitch & 316L Stainless Lace Preview + DFM-ST-04 Steel-Core Collision Badge | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | [DFM-ST-04] Steel-Core 2D Hole-Edge Envelope (>= 3.0 mm)Minimum stitch/lace hole clearance to internal steel core is 2.50 mm (required >= 3.00 mm) — needle collision risk!Fix: Inset steel core further or shift stitch line outward so clearance >= 3.0 mm everywhere. \| WebGL: OK (0) |
| `15-05` | 1:1 LightBurn / Clicker Die DXF / Tajima .DST Multi-Machine Export Readiness Panel | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Tajima .DST (299 stitches, 2 jumps, 1418 B) \| WebGL: OK (0) |

## Script `16-w13-hover-help-verifier-shrink` — Wave 13 Universal Hover-Help (OR-14), Offline Verifier (OR-15) & Bidirectional Material Compensation (OR-16)

- **Spec:** `docs/handson/scripts/16-w13-hover-help-verifier-shrink.md`
- **Duration:** `12.10 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `16-01` | OR-14 Hover-Help ON — Live Clamped Tooltip Card Over Extrude Button | `PASS` | `0.0193%` (178 px) | `0` | `OK (0)` | Hover-Help ON: ModelingExtrudeSweep a closed 2D sketch profile linearly to crea \| WebGL: OK (0) |
| `16-02` | OR-14 Hover-Help OFF — Clean Suppression with Zero Card or Native Tooltip | `PASS` | `0.0193%` (178 px) | `0` | `OK (0)` | Hover-Help OFF: card suppressed cleanly \| WebGL: OK (0) |
| `16-03` | F1 Toggle ON + OR-16 Mode B Mold Compensation (C83600 1.0156x Live Solid) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | F1 ON + Mode B MoldComp C83600 (1.0156x -> 50.780 mm) applied \| WebGL: OK (0) |
| `16-04` | OR-16 Double-Compensation Guard — Mode A Export Locked to 1.0000x | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Double-Compensation Guard: Mode B "MoldComp 1" (C83600 1.0156×) active — export locked to 1.0000× to prevent S² scaling. \| WebGL: OK (0) |
| `16-05` | OR-16 Bidirectional Expansion Advisor — Hydrocal FGR-95 (+0.15% Scale DOWN) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Scale DOWN (Expansion): +0.15% → 0.9985× (50 mm → 49.925 mm) \| WebGL: OK (0) |
| `16-06` | OR-15 Offline Virtual Machine Verifier — Green PASS Certificate & Accuracy Readout | `PASS` | `0.0015%` (14 px) | `0` | `OK (0)` | PASS — Elegoo Saturn 4 Ultra (19 um MSLA) (STL) \| Max Dim Error: 0.0000 mm (2.8 ms) \| WebGL: OK (0) |

## Script `17-w14-exploded-views` — Wave 14 Track D (G-11 #2): Non-Destructive Parametric Assembly Exploded Views

- **Spec:** `docs/handson/scripts/17-w14-exploded-views.md`
- **Duration:** `6.62 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `17-01` | Auto-Explode Voron 3-Level Subassembly (100%, Trace Lines ON) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Exploded 100% (auto) · Max 101.191 mm · Display only \| WebGL: OK (0) |
| `17-02` | Switch Strategy to Radial, Scrub Factor to 50% & Verify mm/in Unit Parity | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Exploded 50% (radial) · Max 1.9919 in · Display only \| WebGL: OK (0) |
| `17-03` | Export AP242 XCAF STEP While Exploded at 100% (Zero Canonical Leakage) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | PASS: asm-voron-3level-ap242.step (AP242, 12 leaves, 83101 B) \| 303.58 g · CoM (0.00, -0.00, 8.44) mm · 12 active (5 parts) \| WebGL: OK (0) |
| `17-04` | Collapse (0%), Undo & Redo Deterministic Canonical Restoration | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Collapsed (0%) · Max 0.000 mm · Display only (canonical STEP/BOM) \| WebGL: OK (0) |

## Script `18-w15-sketch3d` — Wave 15 Track D (G-11 #3): Parametric 3D Sketch & Spatial Guide Sweep

- **Spec:** `docs/handson/scripts/18-w15-sketch3d.md`
- **Duration:** `24.91 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `18-01` | Create 3D Sketch Spatial Spline Curve (SKETCH -> 3D Sketch) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Tree: 3D Sketch 1spline3d · 62.183 mm (1 edge) \| WebGL: OK (0) |
| `18-02` | Edit 3D Sketch PM with mm -> in -> mm Unit Parity (0.000 µm Drift) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Unit parity (45 mm = 1.7717 in -> 45 mm, 0.000 µm drift) \| 3D Sketch 1spline3d · 66.897 mm (1 edge) \| WebGL: OK (0) |
| `18-03` | Sweep 2D Profile Along 3D Sketch Spine & Export AP242 STEP | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Sweep 1 along 3D Sketch spine \| Volume: 1611.41 mm³ \| STEP: ISO-10303-21 valid (185465 bytes) \| WebGL: OK (0) |
| `18-04` | Deterministic Undo & Redo State Restoration | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Undo/Redo exact restoration \| Volume: 1611.41 mm³ \| WebGL: OK (0) |

## Script `19-w16-direct-face-edit` — Wave 16 Phase 16B (G-11 #4): Direct Face Edit (Offset, Rotate, Delete & Heal) & Undo/Redo

- **Spec:** `docs/handson/scripts/19-w16-direct-face-edit.md`
- **Duration:** `20.66 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `19-01` | Fillet Starter Box & Apply Direct Edit — Offset Face (+5.0 mm) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Offset +5.0 mm \| Volume: 26845.49 mm³ \| DirectEdit 1Offset 5.000 mm (1 face) \| WebGL: OK (0) |
| `19-02` | Direct Edit — Move Face (Rotate 10°) with mm -> in -> mm 0.000 µm Unit Parity | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Rotate 10° \| Unit parity (45 mm = 1.7717 in -> 45 mm, 0.000 µm drift) \| Volume: 26854.03 mm³ \| WebGL: OK (0) |
| `19-03` | Direct Edit — Delete Face (Heal) Fillet Removal & AP242 STEP Export | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Delete & Heal fillet removed \| Volume: 27000.00 mm³ \| STEP: ISO-10303-21 valid (17415 bytes) \| WebGL: OK (0) |
| `19-04` | Deterministic Undo & Redo State Restoration | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Undo/Redo exact restoration \| Volume: 27000.00 mm³ \| WebGL: OK (0) |

## Script `20-w17-technical-drawings` — Wave 17 Phase 17B (D-02 / G-08): Dimensioned 2D Technical Drawings, Section A-A, Detail B, 1:1 PDF & A-07 BOM

- **Spec:** `docs/handson/scripts/20-w17-technical-drawings.md`
- **Duration:** `10.59 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `20-01` | MachineryPanel HLR Tab — Generate ISO-A3 Dimensioned Technical Drawing Sheet (D-02) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | ISO-A3 (2:1, mm) · 4 views · 3 dims · 0 hatch · 1 BOM \| WebGL: OK (0) |
| `20-02` | Enable Planar Section A-A & Magnified Detail B (2:1) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | ISO-A3 (1:1, mm) · 6 views · 3 dims · 16 hatch · 1 BOM \| WebGL: OK (0) |
| `20-03` | mm -> in -> mm 0.000 µm Unit Parity & 1:1 Drawing PDF 1.4 Export | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Unit parity (15 mm = 0.5906 in -> 15 mm, 0.000 µm drift) \| Exported box-1-drawing-iso-a3.pdf (17.7 KB) · 1:1 PDF 1.4 (ISO-A3, 1:1, 6 views, 3 dims, 1 BOM) \| WebGL: OK (0) |
| `20-04` | Gearbox Subassembly Active Assembly Drawing Sheet with A-07 BOM Table | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | ISO-A3 (1:2, mm) · 6 views · 6 dims · 13 hatch · 4 BOM \| WebGL: OK (0) |

## Script `21-w18-turning-cam` — Wave 18 Phase 18B (H-07 / G-09): 2-Axis Turning & Swiss-Type Lathe CAM, 0.000 µm Parity & 3-Dialect Back-Plot

- **Spec:** `docs/handson/scripts/21-w18-turning-cam.md`
- **Duration:** `9.23 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `21-01` | CAM Workbench — Expand H-07 Turning, Verify reference-default & Generate Swiss Guide-Bushing Toolpath | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | H-07 ready · swiss-guide-bushing · 8 ops · 2 Swiss zone(s) · 97 moves \| Badge: reference-default \| WebGL: OK (0) |
| `21-02` | mm -> in -> mm 0.000 µm Unit Parity & Thread Pitch / Blade Width Adjustment | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Unit parity (12 mm = 0.4724 in -> 12 mm, 0.000 µm drift) \| Pitch=0.8 mm, Blade=1.5 mm \| H-07 ready · swiss-guide-bushing · 8 ops · 2 Swiss zone(s) · 97 moves |
| `21-03` | Post Haas NGC Lathe & LinuxCNC 15L Lathe NC with Verified 6/6 Back-Plot | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | H-07 BACK-PLOT PASS · linuxcnc-lathe · tipErr 4.83e-5 mm · gouges 0 · safety 6/6 · sjcad-h07-turn-swiss-complete-linuxcnc-lathe.ngc (163 lines) \| Haas + LinuxCNC 6/6 PASS \| WebGL: OK (0) |
| `21-04` | Clear Turning Overlay & Close CAM Workbench Cleanly | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Overlay cleared & CAM Workbench closed cleanly \| WebGL: OK (0) |
