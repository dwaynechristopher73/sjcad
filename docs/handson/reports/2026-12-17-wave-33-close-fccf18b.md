# SJ Cad — Hands-On Visual Verification Run Summary

- **Timestamp (UTC):** `2026-12-18T00:43:59.801Z`
- **Mode:** `normal`
- **Viewport:** `1280x720` (`deviceScaleFactor: 1`)
- **Comparator Tolerance:** `threshold: 0.15`, `maxDiffPixelRatio: 0.005` (`0.5%`)
- **SlowMo:** `40 ms`
- **Static Zero-Hook Guard:** `PASS` (`0` `window.__*` hooks, `0` synthetic RPC bypasses)

## Script `01-workbench-m1` — M1 Workbench, Primitives, ViewCube, Undo/Redo, Units & STEP

- **Spec:** `docs/handson/scripts/01-workbench-m1.md`
- **Duration:** `14.57 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `01-01` | Workbench Ready State (Starter Box 1) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Status: ready \| Tree: Box 1 \| Volume: 24000.00 mm³ \| WebGL: OK (0) |
| `01-02` | Create 50×40×30 mm Box via Ribbon + PropertyManager | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Box 2 \| Volume: 60000.00 mm³ \| WebGL: OK (0) |
| `01-03` | Create Cylinder (R=12 mm, H=45 mm) via PropertyManager | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Box 2 + Cylinder 1 \| Volume: 80357.52 mm³ \| WebGL: OK (0) |
| `01-04` | Pointer Orbit Drag & ViewCube Front Snap | `PASS` | `0.1158%` (1067 px) | `0` | `OK (0)` | Orbit verified \| ViewCube: front \| Volume: 80357.52 mm³ \| WebGL: OK (0) |
| `01-05` | Undo/Redo (Ctrl+Z / Ctrl+Y) & Display Unit Toggle (mm -> in) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Undo/Redo verified \| Units: in \| Volume: 4.9037 in³ \| WebGL: OK (0) |
| `01-06` | Restore mm Units & Trigger ISO-10303-21 STEP Export | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Units: mm \| Volume: 80357.52 mm³ \| STEP: ISO-10303-21 valid (22748 bytes) \| WebGL: OK (0) |

## Script `02-sketcher-m2` — M2 2D Sketcher, Inline Dimensions, Extrude, Revolve & Undo/Redo

- **Spec:** `docs/handson/scripts/02-sketcher-m2.md`
- **Duration:** `24.44 s`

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
- **Duration:** `16.53 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `03-01` | Real 3D Edge Pick & Fillet (R=2.5 mm) on Starter Box 1 | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Box 1 + Fillet 1 \| Volume: 23946.35 mm³ \| WebGL: OK (0) |
| `03-02` | Real 3D Edge Pick & Chamfer (2.5 mm Symmetric) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Fillet 1 + Chamfer 1 \| Volume: 23821.35 mm³ \| WebGL: OK (0) |
| `03-03` | Real 3D Top Face Pick & Inward Shell (1.5 mm) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Shell 1 (1.5 mm inward) \| Volume: 6208.71 mm³ \| WebGL: OK (0) |
| `03-04` | Standalone Boolean Subtract & Keyboard Undo/Redo | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Boolean 1 subtract + Undo/Redo exact \| Volume: 6058.71 mm³ \| WebGL: OK (0) |

## Script `04-persistence-timeline` — INFRA-PERSIST-1 Autosave, Suppress, Timeline Rollback & .sjcad.json Round-Trip

- **Spec:** `docs/handson/scripts/04-persistence-timeline.md`
- **Duration:** `10.02 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `04-01` | Build Multi-Feature Part & Verify Autosave Saved Pill | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Autosave: saved \| Tree: Box 1 + Cylinder 1 \| Volume: 45424.78 mm³ \| WebGL: OK (0) |
| `04-02` | FeatureManager Suppress Toggle Visually Hides Cylinder 1 | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Cylinder 1 suppressed \| Tree & Timeline: data-suppressed=true \| Volume: 36000.00 mm³ \| WebGL: OK (0) |
| `04-03` | Unsuppress & Move Timeline Rollback Bar After Box 1 | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Rollback bar: feat-1 \| Cylinder 1: rolled-back \| Volume: 36000.00 mm³ \| WebGL: OK (0) |
| `04-04` | Restore End-of-Part Rollback, Save .sjcad.json & New Document Reset | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Saved Part1.sjcad.json (v1, 2 features) \| Reset via New: Box 1 (24000.00 mm³) \| WebGL: OK (0) |
| `04-05` | Open Saved .sjcad.json Round-Trip Restores Exact 2-Feature Part | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Round-trip Open exact \| Tree: Box 1 + Cylinder 1 \| Volume: 45424.78 mm³ \| WebGL: OK (0) |

## Script `05-construct-patterns-loft-sweep-m3-1c2` — M3.1c-2 Datums, Patterns, Mirror, Loft & Sweep

- **Spec:** `docs/handson/scripts/05-construct-patterns-loft-sweep-m3-1c2.md`
- **Duration:** `59.78 s`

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
- **Duration:** `47.55 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `06-01` | Enter Top (XY) Sketch, Open Advanced Tools & Project 3D Box 1 Edges | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Projected: 4 lines \| Toast: Projected 4 edge(s); skipped 8 perpendicular/duplicate edge(s). \| Popover: open \| WebGL: OK (0) |
| `06-02` | Create Ellipse, Straight Slot & 6-Sided Regular Polygon via Real Pointer Clicks | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Ellipse: 1 \| Slot: 5 \| Hexagon: 7 \| Profiles: 4 \| WebGL: OK (0) |
| `06-03` | Apply Corner Fillet, Offset, Mirror & Symmetric/Collinear Constraints | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Fillet: 1 \| Offset: 1 \| Symmetric: 2 \| Collinear: 1 \| WebGL: OK (0) |
| `06-04` | Verify Zero-Height Text Diagnostic Guard & Insert Vector Outline Text ("SJ") | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Text("SJ"): 34 lines \| Profiles: 7 \| Guard: PASS \| WebGL: OK (0) |
| `06-05` | Finish Sketch & Extrude Combined M3.4a Profiles (5 mm Solid) | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Tree: Box 1 + Sketch 1 + Extrude 1 \| Volume: 32741.83 mm³ \| WebGL: OK (0) |

## Script `07-m4-studio-params-export` — M4-UI Parameters (fx), Timeline Reorder, Unroll/Squish Heatmap, Leathercraft Studio & Tier-1 Export

- **Spec:** `docs/handson/scripts/07-m4-studio-params-export.md`
- **Duration:** `23.45 s`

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
- **Duration:** `21.28 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `09-01` | M5.1 Multi-Level Assembly Tree, Visibility Toggle, Highlight, BOM & AP242 XCAF STEP | `PASS` | `0.0761%` (701 px) | `0` | `OK (0)` | 303.58 g · CoM (0.00, -0.00, 8.44) mm · 12 active (5 parts) \| PASS: asm-voron-3level-ap242.step (AP242, 12 leaves, 83101 B) \| WebGL: OK (0) |
| `09-02` | M4.1 2D Sketcher Fit-Point Spline + G2 Curvature Continuity Constraint | `PASS` | `0.0130%` (120 px) | `0` | `OK (0)` | Spline: 1 (fitPoint) \| ControlPoly: 1 \| G2: 1 \| WebGL: OK (0) |
| `09-03` | Widened M3.4c Extrude (Thin-Wall + 5° Taper) & Deterministic Undo/Redo | `PASS` | `0.0421%` (388 px) | `0` | `OK (0)` | Thin (2mm) + Taper (5°) Extrude \| Volume: 24138.95 mm³ \| Undo/Redo: PASS \| WebGL: OK (0) |
| `09-04` | OR-03 Casting Shrink (C83600 Reference-Default Badge) & OR-04 Bridgeport DRO Setup Sheet | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Badge: Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2 \| 3D PASS: Part1-bridgeport-dro.md — Bridgeport DRO (0 holes, 0 G-code) MD \| WebGL: OK (0) |

## Script `10-w6-mates-sheet-metal-hlr` — W6-UI: M5.2 3D Mates & Exact B-Rep Clash + M5.3 Sheet Metal (MG-1 Hopper) & Orthographic HLR 2D Drawing

- **Spec:** `docs/handson/scripts/10-w6-mates-sheet-metal-hlr.md`
- **Duration:** `9.33 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `10-01` | M5.2 Machinery Panel: Gearbox Subassembly SE(3) Mate Solver | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | SOLVED (0 iters) · lin 0.00e+0 mm · ang 0.00e+0 rad · DOF 2 \| WebGL: OK (0) |
| `10-02` | M5.2 Exact B-Rep Interference Detection (Seed Clash Demo + Amber Highlight) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Checked 5 / Culled 5 pairs · 1 clash · 4 tangent · 0 clr viol · minClr 0.000 mm \| pinion-1 ↔ wheel-1: CLASH 227.86 mm³ @ (-8.1, 0.0, 18.0) \| WebGL: OK (0) |
| `10-03` | M5.3 Sheet Metal: MG-1 4-Wall Hopper (6061-T6 Test 5 Badge, 3D Bent Solid + 1:1 Flat SVG) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Badge: Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5 \| MG-1 4-Wall Hopper · Flat 285.4×285.4 mm · Area 50810 mm² · 8 bends · 9 holes \| WebGL: OK (0) |
| `10-04` | M5.3 Analytic Orthographic HLR 2D Multi-View Drawing (Third-Angle ASME Y14.5) | `PASS` | `0.0458%` (422 px) | `0` | `OK (0)` | third-angle · 445.6×294.8 mm · FRONT(50v/62h) · TOP(128v/88h) · RIGHT(52v/60h) · ISO(150v/182h) \| WebGL: OK (0) |

## Script `11-w7-horology-workbench` — W7-UI: M6.1 Watch Wheel & H-06 VDA 4955 + M6.2 Jewels/ISO 286/Steady Pins + HG-2 Pair & H-07 Handoff

- **Spec:** `docs/handson/scripts/11-w7-horology-workbench.md`
- **Duration:** `15.32 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `11-01` | M6.1 Horology Panel: Watch Wheel (m=0.05 mm, 60T Epicycloid) & H-06 VDA 4955 Readout | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Classical Reference — normativelyVerified: false (OWNER-INPUTS §4) \| H-06 VDA 4955 (<0.020 mm): 120 edges, 0 faces · minEdge 0.01365 mm \| WebGL: OK (0) |
| `11-02` | M6.2 Friction-Jewel Fits, ISO 286 H7/g6 + JS7 & Asymmetric 180° Steady-Pin Validator | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | [reference-default] Ream Ø1.190 mm (10.0 µm press) · Sideshake 10.0 µm WC[7.5,12.5] RSS[8.2,11.8] Cpk=2.77 · Endshake 20.0 µm Cpk=2.67 · 3D Stack 20.0 µm (PASS) \| Steady Pins (2): ASYMMETRIC FOOLPROOF PASS · dist 9.18 mm \| WebGL: OK (0) |
| `11-03` | HG-2 Pair (m=0.05 mm, 60T × 10T) Micro-Assembly & 12-Step Common(fuzzy=0) Mesh Cycle | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | PASS: 12-step Common(fuzzy=0) · 0 clashes · maxOverlap 0.00e+0 mm³ · a_w=1.7500 mm \| H-06 VDA 4955 (<0.020 mm): 120 edges, 0 faces · minEdge 0.01365 mm \| WebGL: OK (0) |
| `11-04` | HG-2 AP242 XCAF STEP & H-07 DECLARED-GAP Turning Handoff Export (0 G-code) + Clean Clear | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | H-07 DECLARED-GAP Turning Handoff · 0 forbidden G-code tokens \| AP242 STEP (3257132 B) + H-07 DECLARED-GAP Turning Handoff (0 G-code tokens) · hg2-ap242-h07-handoff-package.json (3.17 MB) \| WebGL: OK (0) |

## Script `12-w8-cam-workbench` — W8-UI: Live Multi-Axis CAM Workbench (M7.1 Toolpaths, M7.2 Tri-Dexel/BVH & M7.3 OR-08 Posts)

- **Spec:** `docs/handson/scripts/12-w8-cam-workbench.md`
- **Duration:** `7.00 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `12-01` | Open CAM Workbench & Generate 2D Contour Toolpath (C-03 Analytic Arcs) | `PASS` | `0.1739%` (1603 px) | `0` | `OK (0)` | 62 moves · 24 analytic arcs · cut 540.6 mm · 34.3 s · maxAxisStep 0.00° \| WebGL: OK (0) |
| `12-02` | Sim & Collision: Tri-Dexel + BVH Stock Preview & Seeded Fixture Collision (C-05/C-08) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | RAM: 659.7 KB / 64.00 MB \| Tri-Dexel+BVH @ 0.50 mm · C-05 gouges: 0 (0.0000 mm) · C-08 collisions: 112 · 112 hit(s), max 14.50 mm \| WebGL: OK (0) |
| `12-03` | Post & Back-Plot: OR-08 Priority #1 Haas NGC & #2 LinuxCNC/PathPilot (C-07 PASS) | `PASS` | `0.0001%` (1 px) | `0` | `OK (0)` | C-07 BACK-PLOT PASS · tipErr 1.78e-15 mm · axisErr 0.00e+0° · arcErr 8.88e-16 mm · safety 6/6 OK \| Haas NGC (Owner Class Default) · sjcad-cam-2d-contour-haas-ngc.nc (77 lines, 2.4 KB) \| WebGL: OK (0) |
| `12-04` | Clear CAM Overlay & Close Panel Cleanly | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | CAM overlay cleared & panel closed \| WebGL: OK (0) |

## Script `13-w9-daily-shop-ux` — Wave 9 Daily-Shop UX: 9-Tab Ribbon Workbench, Active B-Rep CAM & Shop Calibration Profile

- **Spec:** `docs/handson/scripts/13-w9-daily-shop-ux.md`
- **Duration:** `7.94 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `13-01` | 9-Tab Ribbon Workbench Overview & 1-Click LEATHER Studio | `PASS` | `0.0688%` (634 px) | `0` | `OK (0)` | 9 tabs visible \| LEATHER 1-click \| LG-2 Wallet (bifold-turned) · 10 parts · 626 stitch holes · 227.0×887.0  \| WebGL: OK (0) |
| `13-02` | 1-Click CAM Tab: Active Document B-Rep 3D Parallel (0.50 mm Verbatim Stepover) | `PASS` | `0.1675%` (1544 px) | `0` | `OK (0)` | CAM 3D Parallel (active-document, stepover=0.5 mm) \| 131 moves · 0 analytic arcs · cut 1254.0 mm · 63.5 s · maxAxisStep 0.00° \| WebGL: OK (0) |
| `13-03` | INSPECT Tab -> Shop Calibration Profile (Tests 1–6) & Global Unit Sync | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Test 5 Sheet Metal: owner-calibrated \| Test 6 CNC: reference-default \| WebGL: OK (0) |

## Script `14-w10-configurations-golden` — Wave 10 Configurations & Design Tables (OR-05), Active Config Switch + Undo/Redo & 1-Click 31-Size Belt Batch Export

- **Spec:** `docs/handson/scripts/14-w10-configurations-golden.md`
- **Duration:** `13.41 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `14-01` | Configurations & Design Table Creation (Params fx + Custom Rows) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Configs: wide (60mm), narrow (20mm) \| Volume: 42000.00 mm³ \| WebGL: OK (0) |
| `14-02` | Active Configuration Switch, Undo/Redo & 31-Size Belt Family Preset | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Undo/Redo: PASS (72000<->24000 mm³) \| Belt Family: 31 rows (active=us-36) \| WebGL: OK (0) |
| `14-03` | 1-Click 31-Size Belt Family Batch Export (.zip + OR-10 Tiled SVG) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Batch PASS: part1-batch.zip (31 configs, 55 files, 2.43 MB) \| WebGL: OK (0) |

## Script `15-w12-realism-and-leather-knowledge` — Wave 12 Product Realism (3D Belt/Buckle/Watch) + Multi-Layer Leather DFM, Stitch/Lace & CAM

- **Spec:** `docs/prompts/waves/wave-12/track-d-app-integration-and-v1-1.md`
- **Duration:** `18.79 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `15-01` | Sculpted 3D Buckled-Loop Belt & Cast Solid Brass Roller Buckle | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | LG-1 Belt (US 38, 38.1 mm heavy-gun) · Horween English Tan Dublin · roller · 2 parts · 458 stitch holes · 1155.7×68.1 mm · Tiled (1016×610): 2 tiles \| WebGL: OK (0) |
| `15-02` | Sculpted Ø40mm Watch Case & Full 17-Jewel Mechanical Movement Showcase | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Complete Mechanical Watch (Ø40mm + 17J) · 90796 tris (defl 1.5e-2 mm) · maxTol 1.0e-4 mm · 17 jewels · 4-stage train · balance · 18 protos \| WebGL: OK (0) |
| `15-03` | Multi-Layer Kydex/PVC Stack & DFM-L04 CO2 Laser Toxic-Fume Hard-Block Banner | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | DFM-L04 CO2 LASER BLOCKED (0 B emitted): Toxic/prohibited plies — Kydex / Boltaron Acrylic-PVC Sheet. Switch to Clicker Die or Knife. \| WebGL: OK (0) |
| `15-04` | 3D Darboux Stitch & 316L Stainless Lace Preview + DFM-ST-04 Steel-Core Collision Badge | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | [DFM-ST-04] Steel-Core 2D Hole-Edge Envelope (>= 3.0 mm)Minimum stitch/lace hole clearance to internal steel core is 2.50 mm (required >= 3.00 mm) — needle collision risk!Fix: Inset steel core further or shift stitch line outward so clearance >= 3.0 mm everywhere. \| WebGL: OK (0) |
| `15-05` | 1:1 LightBurn / Clicker Die DXF / Tajima .DST Multi-Machine Export Readiness Panel | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Tajima .DST (299 stitches, 2 jumps, 1418 B) \| WebGL: OK (0) |

## Script `16-w13-hover-help-verifier-shrink` — Wave 13 Universal Hover-Help (OR-14), Offline Verifier (OR-15) & Bidirectional Material Compensation (OR-16)

- **Spec:** `docs/handson/scripts/16-w13-hover-help-verifier-shrink.md`
- **Duration:** `12.25 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `16-01` | OR-14 Hover-Help ON — Live Clamped Tooltip Card Over Extrude Button | `PASS` | `0.0193%` (178 px) | `0` | `OK (0)` | Hover-Help ON: ModelingExtrudeSweep a closed 2D sketch profile linearly to crea \| WebGL: OK (0) |
| `16-02` | OR-14 Hover-Help OFF — Clean Suppression with Zero Card or Native Tooltip | `PASS` | `0.0193%` (178 px) | `0` | `OK (0)` | Hover-Help OFF: card suppressed cleanly \| WebGL: OK (0) |
| `16-03` | F1 Toggle ON + OR-16 Mode B Mold Compensation (C83600 1.0156x Live Solid) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | F1 ON + Mode B MoldComp C83600 (1.0156x -> 50.780 mm) applied \| WebGL: OK (0) |
| `16-04` | OR-16 Double-Compensation Guard — Mode A Export Locked to 1.0000x | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Double-Compensation Guard: Mode B "MoldComp 1" (C83600 1.0156×) active — export locked to 1.0000× to prevent S² scaling. \| WebGL: OK (0) |
| `16-05` | OR-16 Bidirectional Expansion Advisor — Hydrocal FGR-95 (+0.15% Scale DOWN) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Scale DOWN (Expansion): +0.15% → 0.9985× (50 mm → 49.925 mm) \| WebGL: OK (0) |
| `16-06` | OR-15 Offline Virtual Machine Verifier — Green PASS Certificate & Accuracy Readout | `PASS` | `0.0025%` (23 px) | `0` | `OK (0)` | PASS — Elegoo Saturn 4 Ultra (19 um MSLA) (STL) \| Max Dim Error: 0.0000 mm (3.8 ms) \| WebGL: OK (0) |

## Script `17-w14-exploded-views` — Wave 14 Track D (G-11 #2): Non-Destructive Parametric Assembly Exploded Views

- **Spec:** `docs/handson/scripts/17-w14-exploded-views.md`
- **Duration:** `6.63 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `17-01` | Auto-Explode Voron 3-Level Subassembly (100%, Trace Lines ON) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Exploded 100% (auto) · Max 101.191 mm · Display only \| WebGL: OK (0) |
| `17-02` | Switch Strategy to Radial, Scrub Factor to 50% & Verify mm/in Unit Parity | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Exploded 50% (radial) · Max 1.9919 in · Display only \| WebGL: OK (0) |
| `17-03` | Export AP242 XCAF STEP While Exploded at 100% (Zero Canonical Leakage) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | PASS: asm-voron-3level-ap242.step (AP242, 12 leaves, 83101 B) \| 303.58 g · CoM (0.00, -0.00, 8.44) mm · 12 active (5 parts) \| WebGL: OK (0) |
| `17-04` | Collapse (0%), Undo & Redo Deterministic Canonical Restoration | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Collapsed (0%) · Max 0.000 mm · Display only (canonical STEP/BOM) \| WebGL: OK (0) |

## Script `18-w15-sketch3d` — Wave 15 Track D (G-11 #3): Parametric 3D Sketch & Spatial Guide Sweep

- **Spec:** `docs/handson/scripts/18-w15-sketch3d.md`
- **Duration:** `25.18 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `18-01` | Create 3D Sketch Spatial Spline Curve (SKETCH -> 3D Sketch) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Tree: 3D Sketch 1spline3d · 62.183 mm (1 edge) \| WebGL: OK (0) |
| `18-02` | Edit 3D Sketch PM with mm -> in -> mm Unit Parity (0.000 µm Drift) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Unit parity (45 mm = 1.7717 in -> 45 mm, 0.000 µm drift) \| 3D Sketch 1spline3d · 66.897 mm (1 edge) \| WebGL: OK (0) |
| `18-03` | Sweep 2D Profile Along 3D Sketch Spine & Export AP242 STEP | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Sweep 1 along 3D Sketch spine \| Volume: 1611.41 mm³ \| STEP: ISO-10303-21 valid (185465 bytes) \| WebGL: OK (0) |
| `18-04` | Deterministic Undo & Redo State Restoration | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Undo/Redo exact restoration \| Volume: 1611.41 mm³ \| WebGL: OK (0) |

## Script `19-w16-direct-face-edit` — Wave 16 Phase 16B (G-11 #4): Direct Face Edit (Offset, Rotate, Delete & Heal) & Undo/Redo

- **Spec:** `docs/handson/scripts/19-w16-direct-face-edit.md`
- **Duration:** `20.82 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `19-01` | Fillet Starter Box & Apply Direct Edit — Offset Face (+5.0 mm) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Offset +5.0 mm \| Volume: 26845.49 mm³ \| DirectEdit 1Offset 5.000 mm (1 face) \| WebGL: OK (0) |
| `19-02` | Direct Edit — Move Face (Rotate 10°) with mm -> in -> mm 0.000 µm Unit Parity | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Rotate 10° \| Unit parity (45 mm = 1.7717 in -> 45 mm, 0.000 µm drift) \| Volume: 26854.03 mm³ \| WebGL: OK (0) |
| `19-03` | Direct Edit — Delete Face (Heal) Fillet Removal & AP242 STEP Export | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Delete & Heal fillet removed \| Volume: 27000.00 mm³ \| STEP: ISO-10303-21 valid (17415 bytes) \| WebGL: OK (0) |
| `19-04` | Deterministic Undo & Redo State Restoration | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Undo/Redo exact restoration \| Volume: 27000.00 mm³ \| WebGL: OK (0) |

## Script `20-w17-technical-drawings` — Wave 17 Phase 17B (D-02 / G-08): Dimensioned 2D Technical Drawings, Section A-A, Detail B, 1:1 PDF & A-07 BOM

- **Spec:** `docs/handson/scripts/20-w17-technical-drawings.md`
- **Duration:** `11.01 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `20-01` | MachineryPanel HLR Tab — Generate ISO-A3 Dimensioned Technical Drawing Sheet (D-02) | `PASS` | `0.0222%` (205 px) | `0` | `OK (0)` | ISO-A3 (2:1, mm) · 4 views · 3 dims · 0 hatch · 1 BOM \| WebGL: OK (0) |
| `20-02` | Enable Planar Section A-A & Magnified Detail B (2:1) | `PASS` | `0.0320%` (295 px) | `0` | `OK (0)` | ISO-A3 (1:1, mm) · 6 views · 3 dims · 16 hatch · 1 BOM \| WebGL: OK (0) |
| `20-03` | mm -> in -> mm 0.000 µm Unit Parity & 1:1 Drawing PDF 1.4 Export | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Unit parity (15 mm = 0.5906 in -> 15 mm, 0.000 µm drift) \| Exported box-1-drawing-iso-a3.pdf (17.7 KB) · 1:1 PDF 1.4 (ISO-A3, 1:1, 6 views, 3 dims, 1 BOM) \| WebGL: OK (0) |
| `20-04` | Gearbox Subassembly Active Assembly Drawing Sheet with A-07 BOM Table | `PASS` | `0.0213%` (196 px) | `0` | `OK (0)` | ISO-A3 (1:2, mm) · 6 views · 6 dims · 13 hatch · 4 BOM \| WebGL: OK (0) |

## Script `21-w18-turning-cam` — Wave 18 Phase 18B (H-07 / G-09): 2-Axis Turning & Swiss-Type Lathe CAM, 0.000 µm Parity & 3-Dialect Back-Plot

- **Spec:** `docs/handson/scripts/21-w18-turning-cam.md`
- **Duration:** `9.23 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `21-01` | CAM Workbench — Expand H-07 Turning, Verify reference-default & Generate Swiss Guide-Bushing Toolpath | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | H-07 ready · swiss-guide-bushing · 8 ops · 2 Swiss zone(s) · 97 moves \| Badge: reference-default \| WebGL: OK (0) |
| `21-02` | mm -> in -> mm 0.000 µm Unit Parity & Thread Pitch / Blade Width Adjustment | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Unit parity (12 mm = 0.4724 in -> 12 mm, 0.000 µm drift) \| Pitch=0.8 mm, Blade=1.5 mm \| H-07 ready · swiss-guide-bushing · 8 ops · 2 Swiss zone(s) · 97 moves |
| `21-03` | Post Haas NGC Lathe & LinuxCNC 15L Lathe NC with Verified 6/6 Back-Plot | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | H-07 BACK-PLOT PASS · linuxcnc-lathe · tipErr 4.83e-5 mm · gouges 0 · safety 6/6 · sjcad-h07-turn-swiss-complete-linuxcnc-lathe.ngc (163 lines) \| Haas + LinuxCNC 6/6 PASS \| WebGL: OK (0) |
| `21-04` | Clear Turning Overlay & Close CAM Workbench Cleanly | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Overlay cleared & CAM Workbench closed cleanly \| WebGL: OK (0) |

## Script `22-w19-gdt-multisheet-dro` — Wave 19 Phase 19B (D-02 Ph. 2): GD&T Feature Control Frames, Datum Triangles, Multi-Sheet PDF 1.4 & Bridgeport DRO Hole Table

- **Spec:** `docs/handson/scripts/22-w19-gdt-multisheet-dro.md`
- **Duration:** `11.27 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `22-01` | MachineryPanel HLR — Expand D-02 Ph. 2 GD&T & Generate Sheet 1 (GD&T FCF + Datums [A][B][C]) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Sheet 1/2 · 2 GD&T · 3 Datums · 0 DRO \| WebGL: OK (0) |
| `22-02` | Switch Preview Sheet to Sheet 2 — Bridgeport Series I DRO Hole Table & BOM | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Sheet 2/2 · 2 GD&T · 3 Datums · 0 DRO \| WebGL: OK (0) |
| `22-03` | mm -> in -> um -> mm 0.000 µm Parity on GD&T Tolerance & 1:1 Multi-Sheet PDF Export | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Unit parity (0.025 mm = 0.00098 in = 25 um -> 0.025 mm, 0.000 µm drift) \| Exported box-1-drawing-iso-a3-2sh.pdf (25.0 KB) · 1:1 Multi-Sheet PDF 1.4 (ISO-A3, 2 sheets, 2 GD&T, 0 DRO, 1 BOM) \| WebGL: OK (0) |
| `22-04` | Active Assembly Multi-Sheet GD&T + BOM Pack & Clean MachineryPanel Close | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Assembly pack (Sheet 2/2 · 2 GD&T · 3 Datums · 2 DRO) & MachineryPanel closed cleanly \| WebGL: OK (0) |

## Script `23-w20-step-ap242-pmi` — Wave 20 Phase 20B (X-04): STEP AP242 Semantic PMI Export & Simultaneous D-02 Ph. 1 + Ph. 2 UX

- **Spec:** `docs/handson/scripts/23-w20-step-ap242-pmi.md`
- **Duration:** `10.43 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `23-01` | Simultaneous D-02 Ph. 1 + Ph. 2 Open Accordions (INBOX.md UX Fix) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Both D-02 Ph. 1 (SJ-2042) & Ph. 2 (Position MMC 0.025 mm) simultaneously open \| WebGL: OK (0) |
| `23-02` | Active Part STEP AP242 + Semantic PMI (X-04) Export & 0.000 µm Parity | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Unit parity (0.025 mm = 0.00098 in = 25 um -> 0.025 mm, 0.000 µm drift) \| Exported box-1-ap242-pmi.step (17.4 KB) · STEP AP242 + PMI (3 datums, 2 FCFs, CAx-IF GVP v4.6, 17807 B) \| WebGL: OK (0) |
| `23-03` | Active Gearbox Assembly STEP AP242 + Semantic PMI (X-04) Export | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Assembly X-04 export (Exported two-stage-gearbox-subassembly-ap242-pmi.step (30.6 KB) · STEP AP242 + PMI (3 datums, 2 FCFs, CAx-IF GVP v4.6, 31373 B)) \| WebGL: OK (0) |
| `23-04` | Clean MachineryPanel Close | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | MachineryPanel closed cleanly with Gearbox Subassembly in 3D viewport \| WebGL: OK (0) |

## Script `24-w21-millturn-cy-subspindle` — Wave 21 Phase 21B (H-07 Ph. 2): Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM

- **Spec:** `docs/handson/scripts/24-w21-millturn-cy-subspindle.md`
- **Duration:** `10.53 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `24-01` | CAM Workbench — Reveal Mill-Turn Controls & Generate C-Axis Polar Hex Toolpath | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | H-07 Mill-Turn ready · 1 live op(s) · C-indexes 1 · 19 moves \| Badge: reference-default \| WebGL: OK (0) |
| `24-02` | mm -> in -> um -> mm 0.000 µm Parity & Y-Axis Slot + Sync Sub-Spindle Transfer | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Unit parity (8 mm = 0.3150 in -> 8000 µm -> 8 mm, 0.000 µm drift) \| H-07 Mill-Turn ready · 2 live op(s) · C-indexes 2 · Sub-Spindle G55 · 36 moves |
| `24-03` | Post Haas (G112/G199) & Fanuc (G12.1/M213) Mill-Turn NC with 8/8 Back-Plot PASS | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | H-07 MILL-TURN PASS · safety 8/8 · gouges 0 · fanuc-lathe · tipErr 4.87e-5 mm · sjcad-h07-millturn-swiss-subspindle-complete-fanuc-lathe.nc (121 lines) \| Haas + Fanuc 8/8 PASS \| WebGL: OK (0) |
| `24-04` | Restore turn-swiss-complete (Contextual Hide), Clear Overlay & Close CAM Workbench | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Controls hidden, overlay cleared & CAM Workbench closed cleanly \| WebGL: OK (0) |

## Script `25-w22-3d-pmi-mbd-stackup` — Wave 22 Phase 22B (Option C): Interactive 3D PMI Viewport Overlay & Live H-04 Tolerance Stack-Up Link (True MBD)

- **Spec:** `docs/handson/scripts/25-w22-3d-pmi-mbd-stackup.md`
- **Duration:** `11.20 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `25-01` | Activate 3D PMI Viewport Annotations & Live H-04 Green PASS Capability | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | 3D PMI active + H-04 PASS · Cp 5.49 · Cpk 5.49 · WC [39.9775, 40.0225] mm · RSS [39.9818, 40.0182] mm · 2 FCF / 3 Datums \| WebGL: OK (0) |
| `25-02` | Real Pointer Orbit Re-Projection & Click-to-Highlight Linked H-04 Contributor | `PASS` | `0.0015%` (14 px) | `0` | `OK (0)` | Orbit re-projected & selected ⌖ \| Ø 0.025 Ⓜ \| A \| B \| C -> linked H-04 row highlighted \| WebGL: OK (0) |
| `25-03` | 0.000 µm Unit Parity, Live 0.025 -> 0.250 mm PASS->FAIL Flip & Synchronized STEP AP242 + PMI Export | `PASS` | `0.0015%` (14 px) | `0` | `OK (0)` | 0.000 µm parity \| H-04 FAIL · Cp 0.77 · Cpk 0.77 · WC [39.8650, 40.1350] mm · RSS [39.8699, 40.1301] mm · 2 FCF / 3 Datums \| STEP AP242 + PMI synced \| WebGL: OK (0) |
| `25-04` | Clear 3D PMI Overlay, Restore Multi-Sheet Mode & Clean Workbench Close | `PASS` | `0.0014%` (13 px) | `0` | `OK (0)` | 3D PMI cleared, contextual MBD controls hidden, MachineryPanel closed \| WebGL: OK (0) |

## Script `26-w23-leather-specialty-construction` — Wave 23 Phase 23B (Option A): Multi-Ply Specialty Leather Construction Studio & 1:1 Cut-List CAM

- **Spec:** `docs/handson/scripts/26-w23-leather-specialty-construction.md`
- **Duration:** `8.71 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `26-01` | 3-Ply Raised Bombé Crown Strap SVG Preview & Cut-List Readout | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Bombe 3-ply: 3 plies · ΔW 8.00 mm · ΔL 33.00 mm · Parity 1:1 · Rule 764.1 mm (30.08 in) · Tonnage unknown_factor · Cobra Nm 180 \| WebGL: OK (0) |
| `26-02` | Drop-In Bag Liner Negative Ease & N_A === N_B Mating-Seam Parity | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Drop-In Liner: 3 plies · ΔW 7.60 mm · ΔL 11.31 mm · Parity 1:1 · Rule 2950.6 mm (116.17 in) · Tonnage unknown_factor · Cobra Nm 160 \| WebGL: OK (0) |
| `26-03` | Curved-Mandrel 0.000 µm Unit Parity, L-04 Hide Nesting & Tier-1 Clicker-Die DXF Export | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Curved-Mandrel + L-04 Nesting + Kerf: 0.00 mm · Rule: 772.7 mm (30.42 in) · 3 closed · Tonnage: unknown_factor (Zero-Fabrication — enter die-maker tons/in to check presses) \| WebGL: OK (0) |
| `26-04` | Restore Wallet Template, Hide Specialty Controls & Close Studio Drawer | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored wallet + closed StudioDrawer \| WebGL: OK (0) |

## Script `27-w24-workholding-and-probing` — Wave 24 Phase 24B (Option C): Multi-Setup Workholding & CNC Probing / Bridgeport Series I Edge-Finder Pickup

- **Spec:** `docs/handson/scripts/27-w24-workholding-and-probing.md`
- **Duration:** `9.51 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `27-01` | Soft Jaws Op10 -> Op20 X-Flip (G54/G55) Plan & Fixture Keep-Out Wireframe Overlay | `PASS` | `0.0217%` (200 px) | `0` | `OK (0)` | Workholding PASS · 2 setup(s) (G54/G55) · det(R)=+1 · 6 keep-outs · env OK · 0 collisions · grip 6.35 mm · Z_clr 50.0 mm \| WebGL: OK (0) |
| `27-02` | Haas NGC Renishaw WIPS Bore/Boss Probe (7/7 PASS, M05) & 0.000 µm Unit Parity | `PASS` | `0.0217%` (200 px) | `0` | `OK (0)` | Haas Renishaw: PROBE BACK-PLOT PASS · haas-renishaw · G54 · safety 7/7 · forbidden 0 · haas-probe-bore-boss-center-g54.nc (17 lines) \| WebGL: OK (0) |
| `27-03` | Bridgeport Series I 0.200 in Edge-Finder DRO Pickup Sheet (OR-04: 0 G/M Tokens) | `PASS` | `0.0217%` (200 px) | `0` | `OK (0)` | Bridgeport DRO (OR-04): PROBE BACK-PLOT PASS · bridgeport-edge-finder-dro · G54 · safety 7/7 · forbidden 0 · bridgeport-dro-pickup-corner-xy-pickup-slot1.md (29 lines) \| WebGL: OK (0) |
| `27-04` | Restore 2D Contour, Hide Workholding Controls, Clear Overlay & Close CAM Panel | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored 2d-contour + cleared overlay + closed CamPanel \| WebGL: OK (0) |

## Script `28-w25-horology-chronometry` — Wave 25 Phase 25B (Option B): Horology Mainspring Barrel, Balance-Hairspring Isochronism, Bessel J_1 Poise & ISO 3159 / COSC Bench

- **Spec:** `docs/handson/scripts/28-w25-horology-chronometry.md`
- **Duration:** `7.92 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `28-01` | HG-3 18,000 vph Chronometry Bench Evaluation (>= 46 h Reserve, Bessel J_1 219.54° Null, COSC PASS) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | PASS [hg3-18k] · 18000 vph (2.50 Hz) · Reserve 48.2 h (7.23t, M=9.95 N·mm, SF=1.21) · Poise null 219.54° (Δ@270° -3.24 s/d) · Beat 0.20 ms (ok) · Lift 50.0°/10.5° · COSC PASS (mean 0.58, spread 4.77 s/d) \| WebGL: OK (0) |
| `28-02` | Modern 4 Hz Wristwatch (28,800 vph, >= 42 h) PASS & 0.000 µm Barrel-ID Unit Parity | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | wrist-28k8: PASS [wrist-28k8] · 28800 vph (4.00 Hz) · Reserve 44.2 h (7.08t, M=4.70 N·mm, SF=1.22) · Poise null 219.54° (Δ@270° -2.09 s/d) · Beat 0.20 ms (ok) · Lift 52.0°/10.5° · COSC PASS (mean 0.56, spread 3.42 s/d) \| WebGL: OK (0) |
| `28-03` | Trap H3/H4/H5 Fault Injection (Flat Hairspring, Poise 4.0 µm, Beat Error 1.6 ms) -> COSC & Beat FAIL Banner | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Fault FAIL: FAIL [wrist-28k8] · 28800 vph (4.00 Hz) · Reserve 44.2 h (7.08t, M=4.70 N·mm, SF=1.22) · Poise null 219.54° (Δ@270° -33.47 s/d) · Beat 1.60 ms (fail) · Lift 52.0°/10.5° · COSC FAIL (mean 0.91, spread 54.71 s/d) \| WebGL: OK (0) |
| `28-04` | Restore Default Watch Wheel, Hide Chronometry Controls & Close Horology Panel (Zero-Drift Default UI) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored watch-wheel + closed HorologyPanel \| WebGL: OK (0) |

## Script `29-w26-leather-production-studio` — Wave 26 Phase 26B (Option A): Leathercraft Contoured Frustum Belts, Graded Hide-Yield BOM & Edge-Lacing Spiral Disc CAM

- **Spec:** `docs/handson/scripts/29-w26-leather-production-studio.md`
- **Duration:** `6.18 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `29-01` | Contoured Frustum Belt (US 36, 10°) Concentric-Arc SVG Preview & 41.0 mm Stitch Differential | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Contoured Belt US 36/10°: contoured-belt · 1 parts · ΔStitch 41.0 mm · Interlock 4.60× · 18.16 ft² (1 hide) · Rule 2487.4 mm · Tonnage unknown_factor · Cost unpriced_todo_owner \| WebGL: OK (0) |
| `29-02` | Graded Size-Run & Double Bend 4.60× Interlock Yield + Zero-Fabrication BOM | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Graded Size-Run: graded-size-run · 3 parts · Interlock 4.60× · 18.16 ft² (1 hide) · Rule 7462.3 mm · Tonnage unknown_factor · Cost unpriced_todo_owner \| WebGL: OK (0) |
| `29-03` | Edge-Lacing 2-Yard Splice Schedule & Kerf-Compensated Spiral Disc CAM | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Lacing & Spiral Disc CAM: lacing-spiral-disc · 2 parts · 7 strands (6 splice) · Disc OD 227.7 mm · Rule 1543.1 mm · Tonnage unknown_factor · Cost unpriced_todo_owner \| WebGL: OK (0) |
| `29-04` | Restore Wallet Template, Hide Production Controls & Close StudioDrawer | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored wallet + closed StudioDrawer \| WebGL: OK (0) |

## Script `30-w27-machinery-mechanisms-bench` — Wave 27 Phase 27B (Option B): Industrial Machinery Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Bench

- **Spec:** `docs/handson/scripts/30-w27-machinery-mechanisms-bench.md`
- **Duration:** `5.90 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `30-01` | Grashof 4-Bar Linkage (100/40/90/70 mm) Coupler Locus SVG & 41.75° Transmission Angle | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Grashof 4-Bar: 4-Bar (crank-rocker) · μmin 41.75° · PASS \| WebGL: OK (0) |
| `30-02` | Radial Disc Cam (Cycloidal, Rb=40, rf=10, h=20 mm) Undercut-Free Profile SVG Schematic | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Radial Disc Cam: Radial Cam · αmax 17.85° · ρmin 37.77 mm · PASS \| WebGL: OK (0) |
| `30-03` | Bolted Joint (M10 Cl.10.9) & Shaft-Keyway (Ø25 mm 1045 CD / 6061-T6 Hub) Calculation Bench | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Bolted Joint & Shaft: Bolt C=0.192 · n0=2.23 · 75.0% Fp · Le(Al)=14.30 mm · Shaft 2.26°/m · Key crushing 2.40 (shear 5.70) · WARN · Thread stripping risk: engagement below minimum 14.30 mm (SF = 0.699). \| WebGL: OK (0) |
| `30-04` | Restore Active Document Source, Hide Mechanisms Controls & Close MachineryPanel | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored active-document + closed MachineryPanel \| WebGL: OK (0) |

## Script `31-w28-horology-case-rotor-bench` — Wave 28 Phase 28B (Option D): Watch-Case O-Ring Gland Sealing & Automatic Winding Rotor / Magic-Lever Bench

- **Spec:** `docs/handson/scripts/31-w28-horology-case-rotor-bench.md`
- **Duration:** `6.93 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `31-01` | 200 m Dive Caseback O-Ring (FKM 70A) & Tungsten Magic-Lever Rotor PASS (30-atm-300m-plus, SF_wind = 2.73) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | PASS [dive-200m-magic-lever] · Seal PASS (30-atm-300m-plus, sq=21.4% / cold 21.0%, fill=79.0%, SF_ext=5.20) · Rotor PASS (m=2.63 g, SF_wind=2.73, phi=21.5°, TPD=532, SF_shock=1.39) · Analytical engineering pre-screening only (classical continuum elasticity & reference-default elastomer properties) — NOT an ISO 22810, ISO 6425, or DIN 8310 accredited water-resistance certification. Verify physical watch cases via calibrated dry-vacuum and wet-pressure proof testing. \| WebGL: OK (0) |
| `31-02` | 300 m Radial Crown-Stem Seal PASS & 0.000 µm Cord-Diameter / Extrusion-Gap Unit Parity | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | tool-300m-crown-stem: PASS [tool-300m-crown-stem] · Seal PASS (30-atm-300m-plus, sq=14.9% / cold 14.5%, fill=73.8%, SF_ext=2.71) · Rotor PASS (m=2.63 g, SF_wind=2.73, phi=21.5°, TPD=532, SF_shock=1.39) · Analytical engineering pre-screening only (classical continuum elasticity & reference-default elastomer properties) — NOT an ISO 22810, ISO 6425, or DIN 8310 accredited water-resistance certification. Verify physical watch cases via calibrated dry-vacuum and wet-pressure proof testing. \| WebGL: OK (0) |
| `31-03` | Trap H9/H11 Fault Injection (NBR 60A + 0.25 mm Gap + Brass Sleeve Reverser) -> Extrusion Blowout & STALLED Red FAIL Banner | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Trap H9/H11 FAIL: FAIL [brass-stall-trap-demo] · Seal FAIL (5-atm-50m, sq=21.7% / cold 21.3%, fill=81.4%, SF_ext=0.45) · Rotor FAIL (m=1.19 g, SF_wind=0.75, STALLED, TPD=461, SF_shock=1.62) · Analytical engineering pre-screening only (classical continuum elasticity & reference-default elastomer properties) — NOT an ISO 22810, ISO 6425, or DIN 8310 accredited water-resistance certification. Verify physical watch cases via calibrated dry-vacuum and wet-pressure proof testing. \| WebGL: OK (0) |
| `31-04` | Restore Default Watch Wheel, Hide Case/Rotor Controls & Close Horology Panel (Zero-Drift Default UI) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored watch-wheel + closed HorologyPanel \| WebGL: OK (0) |

## Script `32-w29-leather-forming-seam-studio` — Wave 29 Phase 29B (Option A): Leathercraft Wet-Molding Tooling, Turned-Bag Corner Darts & Seam Tension Balance Studio

- **Spec:** `docs/handson/scripts/32-w29-leather-forming-seam-studio.md`
- **Duration:** `8.51 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `32-01` | Wet-Molding Tooling (LG-4 Baseline A, 3 Patterns + SVG Preview) & 0.000 µm Unit Parity Across 3 Linear Inputs | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Wet-Mold Baseline A: wet-mold-tooling · 3 parts · PASS · Cavity ok · Stretch 17.8% · Thin 23.6% · Rule 1963.1 mm \| WebGL: OK (0) |
| `32-02` | Turned-Bag Corner-Dart Relief (7 Darts/Corner) & Wrapped Piping Bias Strip SVG Preview | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Turned Gusset Darts: turned-gusset-darts · 2 parts · PASS · Turn ok · 7 darts · Pipe 26.4 mm · Rule 2256.6 mm \| WebGL: OK (0) |
| `32-03` | Cobra Class 4 Lockstitch Tension Balance (Trap L16 22 N knots-on-top FAIL -> 10.14 N balanced PASS Flip) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | FAIL(seam-tension-balance · 1 parts · FAIL · z* 0.316 (knots-on-top) · Needle ok · Rule 320.0 mm) -> PASS(seam-tension-balance · 1 parts · PASS · z* 0.500 (balanced) · Needle ok · Rule 320.0 mm) \| WebGL: OK (0) |
| `32-04` | Restore Wallet Template, Hide Forming Controls & Close StudioDrawer (Zero-Drift Default UI) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored wallet + closed StudioDrawer \| WebGL: OK (0) |

## Script `33-w30-cam-highspeed-trochoidal-sld` — Wave 30 Phase 30B (Option C): High-Speed Trochoidal/RCTF Slot Milling, Endmill Deflection & Altintas-Budak Chatter SLD

- **Spec:** `docs/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.md`
- **Duration:** `13.12 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `33-01` | Nominal Haas Mini Mill Al 6061-T6 Trochoidal+SLD PASS, 3D Overlay & 0.000 µm Unit Parity Across 4 Linear Inputs | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Nominal Haas PASS: HS CAM PASS · RCTF 1.667 · corner ok · defl 18.43 µm · chatter stable-lobe-pocket (sweet 10000 RPM) \| WebGL: OK (0) |
| `33-02` | Corner Choke (Trap C2b R_c = 5.1 mm) & Uncompensated Rubbing (Trap C1a) FAIL Interlocks | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | CornerChoke(HS CAM FAIL · RCTF 1.667 · corner corner-choke-fail · defl 18.43 µm · chatter stable-lobe-pocket (sweet 10000 RPM)) -> Rubbing(HS CAM FAIL · RCTF 1.000 · corner corner-peel-required-warn · defl 32.42 µm · chatter chatter-unstable-fail (sweet 9150 RPM)) \| WebGL: OK (0) |
| `33-03` | Bridgeport Series I Manual DRO-Only Sheet Emission (OR-04: 0 Forbidden G/M Tokens) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Bridgeport DRO (OR-04): HS POST PASS · bridgeport-series-1 · trochoidal-slot-bridgeport-dro.md (21 lines) · forbidden 0 · sweet 3460 RPM \| WebGL: OK (0) |
| `33-04` | Restore 2D Contour, Hide High-Speed Controls, Clear Overlay & Close CAM Panel (Zero-Drift Default UI) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored 2d-contour + cleared overlay + closed CamPanel \| WebGL: OK (0) |

## Script `34-w31-assembly-springs-belleville` — Wave 31 Phase 31B (Option B): Helical Compression/Torsion Springs & Almen-Laszlo Belleville Disc-Spring Bench

- **Spec:** `docs/handson/scripts/34-w31-assembly-springs-belleville.md`
- **Duration:** `12.37 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `34-01` | Nominal BaseS1 Helical Compression PASS, 1:1 Coil Schematic SVG & 0.000 µm Parity Across 4 Linear Inputs | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | BaseS1 Compression PASS: Compression k=6.18 N/mm · Kw=1.184 · ns=2.28 · nf=1.66 · PASS \| WebGL: OK (0) |
| `34-02` | Slender Unguided Buckling (Trap S2) & Helical Torsion Wrong-Way Unwind (Trap S4a) FAIL Guards | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | TrapS2(Compression k=3.71 N/mm · Kw=1.184 · ns=1.48 · nf=0.99 · FAIL · Euler-Haringx buckling failure: y_cr = 14.329 mm < y_max = 16.000 mm (n_buck = 0.896).) -> TrapS4a(Torsion k=9.01 N·mm/° · ny=0.92 · nf=1.09 · clr=1.83 mm · FAIL · Wrong-way unwind loading opposes cold-coiling residual stress (0.60x effective bending yield knockdown).) \| WebGL: OK (0) |
| `34-03` | Almen-Laszlo Belleville Snap-Through (Trap S5a h0/t=2.0) & Parallel-Stack Hysteresis (Trap S6 np=5) FAIL Guards | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | TrapS5a(Belleville (snap-through-negative-rate) · Fload=22043.1 N · hyst=6.0% · nf=0.21 · FAIL · Snap-through instability: s_max = 2.667 mm >= s_peak = 2.367 mm.) -> TrapS6(Belleville (regressive-monotonic) · Fload=23815.6 N · hyst=48.6% · nf=1.21 · FAIL · Excessive parallel-stack friction hysteresis (48.57%, f_fric = 0.230, n_p = 5).) \| WebGL: OK (0) |
| `34-04` | Restore Active Document Source, Hide Springs Controls & Close MachineryPanel (Zero-Drift Default UI) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored active-document + closed MachineryPanel \| WebGL: OK (0) |

## Script `35-w32-leather-closures-handle-anchor` — Wave 32 Phase 32B (Option A): Leathercraft Zipper-Channel/Corners & Rolled-Handle/D-Ring Box-X Studio

- **Spec:** `docs/handson/scripts/35-w32-leather-closures-handle-anchor.md`
- **Duration:** `12.91 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `35-01` | Nominal BaseL1/BaseL2/BaseL3 Full Closure Workbench PASS, 4-Pattern SVG Preview & 0.000 µm Parity Across 5 Linear Inputs | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Full Closure PASS: full-closure-workbench · 4 parts · PASS · Zip size-5 · Win 10.8 mm · Corner ok · Handle 48.9 mm · Arch ok · Chape ok · SF 2.81 (ok) · Rule 1835.6 mm \| WebGL: OK (0) |
| `35-02` | Cobra Standard Foot Collision (Trap L17a) & #8 Metal 12 mm Tight Corner Teeth-Jam (Trap L18a) FAIL Guards | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | TrapL17a(zipper-channel-corners · 2 parts · FAIL · Zip size-5 · Win 9.8 mm · Corner straight-ok · Foot HIT · Rule 1022.8 mm) -> TrapL18a(zipper-channel-corners · 2 parts · FAIL · Zip size-8 · Win 12.6 mm · Corner teeth-jam-fail · Rule 1043.8 mm) \| WebGL: OK (0) |
| `35-03` | Rolled-Handle 30 mm Arch Underside Buckle (Trap L20b) & Oversized Chape Jam / Overload (Trap L21b) FAIL Guards | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | TrapL20b/L21b/Overload FAIL: handle-chape-anchor · 2 parts · FAIL · Handle 48.9 mm · Arch underside-buckle-fail · Chape chape-jam-fail · SF 0.99 (structural-overload-fail) · Rule 811.8 mm \| WebGL: OK (0) |
| `35-04` | Restore Wallet Template, Hide Closure Controls & Close StudioDrawer (Zero-Drift Default UI) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored wallet + closed StudioDrawer \| WebGL: OK (0) |

## Script `36-w33-horology-complications-bench` — Wave 33 Phase 33B (Option D): HG-3 Mechanical Chronograph & Calendar Complications Bench

- **Spec:** `docs/handson/scripts/36-w33-horology-complications-bench.md`
- **Duration:** `7.67 s`

| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `36-01` | HG-3 Column-Wheel + Horizontal Clutch & 31T Calendar Baseline PASS (SF_rst = 4.00, DXF OK) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | PASS [hg3-column-wheel-horiz] · Chrono PASS (cw=ok, cl=ok 1.18°, hc=ok SF_rst=4.00 SF_hand=6.23) · Calendar PASS (j=ok SF_y=3.53 SF_f=2.34, qs=safe-window-ok DZ=[20.84h,3.16h], trq=ok SF=7.34) · DXF OK \| WebGL: OK (0) |
| `36-02` | Instantaneous 90° Snail-Cam Date PASS (SF = 30.07) & 0.000 µm 3-Input Unit Parity | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | snail-instantaneous-date: PASS [snail-instantaneous-date] · Chrono PASS (cw=ok, cl=ok 1.18°, hc=ok SF_rst=4.00 SF_hand=6.23) · Calendar PASS (j=ok SF_y=3.53 SF_f=2.34, qs=safe-window-ok DZ=[17.50h,1.50h], trq=ok SF=30.07) · DXF OK \| WebGL: OK (0) |
| `36-03` | Trap H17a (22:30 Quickset Jam) & Trap H15a (Dry Heart-Cam 180° Self-Lock) -> Red FAIL Banner | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Trap H17a/H15a FAIL: FAIL [heart-cam-lock-trap-demo] · Chrono FAIL (cw=ok, cl=ok 1.18°, hc=heart-cam-self-lock-fail SF_rst=0.00 SF_hand=null) · Calendar PASS (j=ok SF_y=3.53 SF_f=2.34, qs=safe-window-ok DZ=[20.84h,3.16h], trq=ok SF=7.34) · DXF OK \| WebGL: OK (0) |
| `36-04` | Restore Default Watch Wheel, Hide Complications Controls & Close Horology Panel (Zero-Drift Default UI) | `PASS` | `0.0000%` (0 px) | `0` | `OK (0)` | Restored watch-wheel + closed HorologyPanel \| WebGL: OK (0) |
