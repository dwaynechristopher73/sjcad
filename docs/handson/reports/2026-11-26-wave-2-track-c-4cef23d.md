# SJ Cad — Hands-On Visual Verification Report (`Wave 2 Track C / M3.4a-UI`)

- **Date:** `2026-11-26`
- **Timestamp (UTC):** `2026-11-26T16:09:49.690Z`
- **Slice:** `Wave 2 Track C (M3.4a-UI)` — 3D-Edge Project, Pure-TS Vector Stroke/Outline Text & Advanced Sketcher Workbench UI (`UI-touching`: sole UI-modifying track in Wave 2)
- **Branch:** `feat/wave-2-track-c`
- **Verified Code Commit:** `4cef23d` (`feat(wave-2-track-c): add 3D-edge project, pure-TS vector text & M3.4a advanced sketcher UI (S-03)`)
- **Golden Baseline Commit (New Script `06-sketcher-m3-4a`, ADR `013` §6.3):** `a673847` (`golden(06-sketcher-m3-4a): approve 06-01..06-05 — primary-model full-size inspection passed (0 defects, 5/5 PROVED_FAIL)`)
- **Existing Goldens (`01`–`05`):** **`100%` byte-identical** (`0` edits under `docs/handson/goldens/01-*` through `05-*`)
- **Host / Display:** Desktop Ubuntu 24.04.5 LTS (`DISPLAY=:2`), headed Chromium against production `vite preview` (`http://127.0.0.1:4173`)
- **Viewport & Scale:** `1280×720` (`921,600 px`), `deviceScaleFactor: 1`
- **Comparator Engine & Tolerance (ADR `013` §6):** `pixelmatch@8.0.0` + `pngjs@7.0.0` | `threshold: 0.15` | `maxDiffPixelRatio: 0.005` (`0.5000%` max)
- **Pacing:** Default live-watch `slowMo: 250 ms`
- **Static Zero-Hook Guard:** **`PASS`** (`6` script files audited, **`0` `window.__*` hooks**, `0` synthetic Worker RPC bypasses, `0` `ydotool`/`wtype`)

---

## Executive Summary

| Gate | Result | Details |
| :--- | :---: | :--- |
| Blank-Draw Negative Control (`npm run test:handson:prove-failure -- --script=06`) | **`5/5 PROVED_FAIL` (`100%`)** | Every `06-*` step failed pixelmatch decisively on blank draw (`2.2108%`–`7.4978%` diff, `4.4×`–`15.0×` above the `0.5000%` ceiling), proving all 5 new pixel checks catch real rendering regressions. |
| Full-Size Primary-Model Visual Inspection (ADR `013` §6.5) | **`5/5` inspected (`0` defects)** | All 5 full-size `1280×720` PNGs (`06-01.png` through `06-05.png`) inspected directly via `read_file` on the primary high-reasoning model prior to committing `a673847`. Confirmed unobstructed foreground placement of extruded `"SJ"` 3D text in `06-05`. |
| Full-Suite Desktop Regression (`npm run test:handson`, `01`–`06`) | **`32/32 PASS` (`100%`)** | **`28/32` steps at exact `0.0000%` (`0 px`) diff**; `01-01` at `0.0197%` (`182 px`), `02-01`/`02-02`/`02-04` at `0.0113%` (`104 px`, `44×` below `0.5000%`, reflecting only the compact collapsed `More ▾` trigger button in the empty right margin of the `SKETCH` ribbon with zero reflow); `0` `NEW`, `0` `FAIL`, `0` console errors, `0` page errors, `WebGL OK (0)` on every step. |
| `01`–`05` Golden Baseline Immutability | **`PASS` (`0` edits)** | `git diff --name-only main..HEAD` confirms zero modifications to `docs/handson/goldens/01-*`..`05-*`. |

---

## Per-Script & Per-Step Verification Results (`4cef23d` + Golden `a673847`)

### Script `01-workbench-m1` — M1 Workbench, Primitives, ViewCube, Undo/Redo, Units & STEP (`30.78 s`)
- **Spec:** [`docs/handson/scripts/01-workbench-m1.md`](../scripts/01-workbench-m1.md)

| Step | Title | Status | Diff Ratio | Console/Page | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `01-01` | Workbench Ready State (Starter Box 1) | **`PASS`** | `0.0197%` (`182 px`) | `0 / 0` | `OK (0)` | Status: ready \| Tree: Box 1 \| Volume: `24000.00 mm³` |
| `01-02` | Create `50×40×30 mm` Box via Ribbon + PropertyManager | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Tree: Box 2 \| Volume: `60000.00 mm³` |
| `01-03` | Create Cylinder (`R=12 mm, H=45 mm`) via PropertyManager | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Tree: Box 2 + Cylinder 1 \| Volume: `80357.52 mm³` |
| `01-04` | Pointer Orbit Drag & ViewCube Front Snap | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Orbit verified \| ViewCube: front \| Volume: `80357.52 mm³` |
| `01-05` | Undo/Redo (`Ctrl+Z` / `Ctrl+Y`) & Display Unit Toggle (`mm -> in`) | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Undo/Redo verified \| Units: in \| Volume: `4.9037 in³` |
| `01-06` | Restore `mm` Units & Trigger ISO-10303-21 STEP Export | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Units: mm \| STEP valid (`22748 bytes`) |

### Script `02-sketcher-m2` — M2 2D Sketcher, Inline Dimensions, Extrude, Revolve & Undo/Redo (`55.94 s`)
- **Spec:** [`docs/handson/scripts/02-sketcher-m2.md`](../scripts/02-sketcher-m2.md)

| Step | Title | Status | Diff Ratio | Console/Page | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `02-01` | Enter Sketch on Origin Top (XY) Plane & Draw Rectangle | **`PASS`** | `0.0113%` (`104 px`) | `0 / 0` | `OK (0)` | Overlay active (Top) \| 4 lines \| 1 profile \| 4 DOF |
| `02-02` | Apply & Edit Inline Dimensions via Double-Click + Keyboard (`40×25 mm`) | **`PASS`** | `0.0113%` (`104 px`) | `0 / 0` | `OK (0)` | Dims: `40.00 mm × 25.00 mm` \| 1 profile |
| `02-03` | Finish Sketch & Extrude `40×25×15 mm` Solid | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Tree: Sketch 1 + Extrude 1 \| Volume: `15000.00 mm³` |
| `02-04` | Create Second Dimensioned Sketch on Origin Front (XZ) Plane | **`PASS`** | `0.0113%` (`104 px`) | `0 / 0` | `OK (0)` | Overlay active (Front) \| Profile: `10.00 × 10.00 mm` |
| `02-05` | Finish Sketch 2 & Revolve `360°` Around Sketch Y Axis | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Tree: Sketch 1, Extrude 1, Sketch 2, Revolve 1 \| Volume: `37397.85 mm³` |
| `02-06` | Undo (`Ctrl+Z`), Redo (`Ctrl+Y`) & Top-Down Verification | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Undo/Redo exact \| ViewCube: top \| Volume: `37397.85 mm³` |

### Script `03-dressing-m3-1c1` — M3.1c-1 Solid Dressing (`41.60 s`)
- **Spec:** [`docs/handson/scripts/03-dressing-m3-1c1.md`](../scripts/03-dressing-m3-1c1.md)

| Step | Title | Status | Diff Ratio | Console/Page | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `03-01` | Real 3D Edge Pick & Fillet (`R=2.5 mm`) on Starter Box 1 | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Box 1 + Fillet 1 \| Volume: `23946.35 mm³` |
| `03-02` | Real 3D Edge Pick & Chamfer (`2.5 mm` Symmetric) | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Fillet 1 + Chamfer 1 \| Volume: `23821.35 mm³` |
| `03-03` | Real 3D Top Face Pick & Inward Shell (`1.5 mm`) | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Shell 1 (`1.5 mm` inward) \| Volume: `6208.71 mm³` |
| `03-04` | Standalone Boolean Subtract & Keyboard Undo/Redo | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Boolean 1 subtract + Undo/Redo exact \| Volume: `6058.71 mm³` |

### Script `04-persistence-timeline` — INFRA-PERSIST-1 Persistence & Timeline (`21.26 s`)
- **Spec:** [`docs/handson/scripts/04-persistence-timeline.md`](../scripts/04-persistence-timeline.md)

| Step | Title | Status | Diff Ratio | Console/Page | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `04-01` | Build Multi-Feature Part & Verify Autosave Saved Pill | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Autosave: saved \| Box 1 + Cylinder 1 \| Volume: `45424.78 mm³` |
| `04-02` | FeatureManager Suppress Toggle Visually Hides Cylinder 1 | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Cylinder 1 suppressed \| Volume: `36000.00 mm³` |
| `04-03` | Unsuppress & Move Timeline Rollback Bar After Box 1 | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Rollback bar: `feat-1` \| Volume: `36000.00 mm³` |
| `04-04` | Restore End-of-Part Rollback, Save `.sjcad.json` & New Document Reset | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Saved `Part1.sjcad.json` \| Reset via New: Box 1 (`24000.00 mm³`) |
| `04-05` | Open Saved `.sjcad.json` Round-Trip Restores Exact 2-Feature Part | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Round-trip Open exact \| Volume: `45424.78 mm³` |

### Script `05-construct-patterns-loft-sweep-m3-1c2` — M3.1c-2 Datums, Patterns, Mirror, Loft & Sweep (`156.20 s`)
- **Spec:** [`docs/handson/scripts/05-construct-patterns-loft-sweep-m3-1c2.md`](../scripts/05-construct-patterns-loft-sweep-m3-1c2.md)

| Step | Title | Status | Diff Ratio | Console/Page | WebGL | Observed State |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `05-01` | Base Sketch 1 (`20×20 mm`) & Offset DatumPlane 1 (`Z=+30 mm`) | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Sketch 1 (`20×20`) + Datum Plane 1 (`Z=+30 mm`) |
| `05-02` | Create Directional DatumAxis 1 (`(0,0,0) -> (0,0,42)`) | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Datum Plane 1 + Datum Axis 1 (`Z 0->42 mm`) |
| `05-03` | Real 3D Pick of Datum Plane 1 + Sketch 2 (`10×10 mm`) & Ruled Loft 1 | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | 3D DatumPlane pick + Ruled Loft 1 \| Volume: `7000.00 mm³` |
| `05-04` | LinearPattern (`2×2` Bodies) & Mirror Across Origin YZ | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Linear Pattern 1 (`2×2`) + Mirror 1 (YZ) \| Volume: `15000.00 mm³` |
| `05-05` | Tapered Sweep 1 (`Linear Scale 1.0 -> 0.5`) Along Vertical Spine | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Tapered Sweep 1 (`1.0 -> 0.5`, `+630 mm³`) \| Volume: `15630.00 mm³` |
| `05-06` | CircularPattern (`3×` Around DatumAxis 1) & Keyboard Undo/Redo | **`PASS`** | `0.0000%` (`0 px`) | `0 / 0` | `OK (0)` | Circular Pattern 1 (`3×`) + Undo/Redo \| Volume: `20430.00 mm³` |

### Script `06-sketcher-m3-4a` — M3.4a Advanced Sketcher UI, 3D-Edge Project, Vector Text & 3D Extrude (`89.19 s`)
- **Spec:** [`docs/handson/scripts/06-sketcher-m3-4a.md`](../scripts/06-sketcher-m3-4a.md)
- **Approved Goldens:** [`docs/handson/goldens/06-sketcher-m3-4a/`](../goldens/06-sketcher-m3-4a/) (`a673847`)

| Step | Title | Status | Diff Ratio | Blank-Draw Control | Console/Page | WebGL | Primary-Model Visual & State Verdict |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `06-01` | Enter Top (XY) Sketch, Open Advanced Tools & Project 3D Box 1 Edges | **`PASS`** | `0.0000%` (`0 px`) | `PROVED_FAIL` (`2.2108%` / `20,375 px`) | `0 / 0` | `OK (0)` | Green `Fully Constrained · 0 DOF · 1 profile` badge, 4 welded projected Box 1 edges, amber warning toast (`skipped 8 perpendicular/duplicate edge(s)`), crisp dark `ADVANCED SKETCH TOOLS (M3.4a)` popover. |
| `06-02` | Create Ellipse, Straight Slot & 6-Sided Regular Polygon via Real Pointer Clicks | **`PASS`** | `0.0000%` (`0 px`) | `PROVED_FAIL` (`6.5526%` / `60,389 px`) | `0 / 0` | `OK (0)` | Orthographic Top view showing projected Box 1 + smooth `<ellipse>` upper-left + tangent-capped Straight Slot (`T`/`=` badges, dashed centerline) lower-left + 6-sided regular hexagon (`=`/`×` badges, dashed inscribed circle) upper-right; `4 profiles`. |
| `06-03` | Apply Corner Fillet, Offset, Mirror & Symmetric/Collinear Constraints | **`PASS`** | `0.0000%` (`0 px`) | `PROVED_FAIL` (`7.4978%` / `69,100 px`) | `0 / 0` | `OK (0)` | Lower-right rectangle with crisp `R 4.000 mm` corner fillet arc (`T` badges), `4 mm` offset segment below, vertical dashed construction mirror axis with `⇄` (`symmetric`, 2) & `═` (`collinear`, 1) glyphs, honest amber redundant-constraint badge; `5 profiles`. |
| `06-04` | Verify Zero-Height Text Diagnostic Guard & Insert Vector Outline Text (`"SJ"`) | **`PASS`** | `0.0000%` (`0 px`) | `PROVED_FAIL` (`7.2549%` / `66,861 px`) | `0 / 0` | `OK (0)` | Zero-height text diagnostic guard passed (`data-kind="error"` toast without state corruption); clean closed-outline vector `"SJ"` contours (`34` lines, `2` glyphs, `7` total profiles) rendered unobstructed below Box 1 with info toast. |
| `06-05` | Finish Sketch & Extrude Combined M3.4a Profiles (`5 mm` Solid) | **`PASS`** | `0.0000%` (`0 px`) | `PROVED_FAIL` (`4.4832%` / `41,317 px`) | `0 / 0` | `OK (0)` | Crisp 3D Iso viewport showing Box 1 alongside extruded elliptical boss, stadium slot, hexagon prism, corner-filleted block, and hero foreground 3D `"SJ"` embossed letters; `Vol 32741.83 mm³`, `1544 tris / 2202 verts`, `Saved` pill green. |
