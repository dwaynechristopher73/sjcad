# SJ Cad User Guide (`v1.19.0`)

Welcome to **SJ Cad**, a local-first parametric 3D CAD/CAM workbench designed for daily shop use across **Leathercraft**, **Industrial Machinery**, and **Mechanical Horology**. Everything runs directly in your browser with zero cloud account required.

> **Complete Platform & Science Manual:** For full platform internals, the exact mathematical derivations behind every calculation (`EQ-*` provenance ledger), physical root-cause troubleshooting ("Why is my part off?"), and the executable CI calculation audit, see **[docs/manual/README.md](./manual/README.md)** or open **`/manual.html`** (`http://127.0.0.1:4173/manual.html`) 100% offline.

---

## 1. Launching, Offline PWA & Local File Workflows

### Running Locally
After installing dependencies (`npm install`) and building (`npm run build`), start the zero-dependency local server:

```bash
npm run start
# Or invoke directly with optional flags:
#   node scripts/serve-dist.mjs --port 4173 --host 127.0.0.1 --open
```

> **Security & Cross-Origin Isolation:** SJ Cad uses `SharedArrayBuffer`, a dedicated Web Worker, and a Service Worker. These browser features require a **Secure Context** (`http://127.0.0.1`, `http://localhost`, or `https://`). If you bind to a LAN IP such as `--host 0.0.0.0`, the server prints a warning — terminate HTTPS with a local reverse proxy, Tailscale HTTPS, or `mkcert` before opening remotely.

### Installing as an Offline Desktop App (PWA)
1. Open `http://127.0.0.1:4173/` in Chromium (Chrome, Brave, Edge, or Ungoogled Chromium).
2. Click the **Install** icon in the address bar.
3. SJ Cad precaches the HTML shell, JS bundles, OCCT WASM kernel, and `192×192` / `512×512` icons in local `CacheStorage`. You can disconnect from the internet, reload, model parts, and export shop files 100% offline.

### Native File Workflows (`Ctrl+S`, Shop Output Folder & Drag-and-Drop)
- **Open & In-Place Save (`Ctrl+S` / `Cmd+S`):** On Chromium browsers supporting the File System Access (FSA) API, opening or saving a `.sjcad.json` document remembers its file handle so subsequent `Ctrl+S` presses overwrite the file directly on disk. Clicking **New** clears the remembered handle so you never accidentally overwrite the previous project.
- **Shop Output Folder:** In the **`EXPORT`** tab, click **Shop Output Folder** to choose a local destination directory (for example `~/shop/lightburn/` or `~/shop/cnc/`). Once write permission is granted, exported SVG, DXF, HPGL, STEP, STL, 3MF, Setup Sheets, and G-code files save directly into that folder with byte-for-byte deterministic fidelity (`K-08`). If permission is revoked or you are on Firefox/Safari, SJ Cad automatically falls back to standard browser downloads.
- **Drag-and-Drop & OS File Launch:** Drag any `.sjcad.json` document onto the 3D viewport to open it immediately (dropping unsupported non-JSON files displays a non-crashing alert banner). When installed as a PWA on supported OSes, double-clicking a `.sjcad.json` file opens it directly in SJ Cad.
- **Crash-Safe Autosave:** Document changes automatically persist to browser storage (`localStorage` + IndexedDB) so unexpected tab closures recover cleanly on reload.

---

## 2. Workbench Tour (All 9 Tabs)

SJ Cad organizes modeling and manufacturing tools across **9 top-level ribbon tabs**:

1. **`SOLID`** — Core parametric 3D modeling: sketch-driven Extrude/Revolve/Cut, primitives (Box, Cylinder, Sphere, Cone, Torus), Modify (Fillet, Chamfer, Shell, Boolean Union/Subtract/Intersect), Construct (Datum Planes & Axes), Linear/Circular Patterns & Mirror, Loft & Sweep with guide curves, Solid Tools (**Direct Edit `G-11` #4** — Offset Face, Move Face Translate/Rotate, Delete Face & Heal — plus isotropic & native anisotropic `gp_GTrsf` **Mold Comp `OR-16`**), and History Undo/Redo.
2. **`SKETCH`** — 2D parametric sketcher with 21 geometric/dimensional constraints (including symmetric, collinear, and G2 spline continuity), drawing tools (Line, Rectangle, Circle, Arc, Ellipse, Slot, Polygon, Control/Fit Splines, Text), modify tools (Offset, Trim, Extend, Fillet, Mirror, Pattern, Project), live DOF/redundancy diagnostics, and **3D Sketch (`G-11` #3)** spatial curves (`line3d`, `polyline3d`, `arc3d`, `spline3d`, `helix3d`, `curveOnSurface3d`) feeding `Sweep` primary spines & auxiliary guide rails.
3. **`LEATHER`** — Direct access to **Leather Studio** (belts, wallets, watch straps, gussets, **Multi-Ply Specialty Construction Studio & 1:1 Cut-List CAM Engine** [`specialty-multi-ply`], **Production Grading, Lacing & Hide Yield Studio** [`production-grading-lacing`: contoured frustum belts, commercial `US`/`EU` graded size runs, hardware fastener stackup, `2-yard rule` edge-lacing splice schedules & kerf-compensated Archimedean spiral lace-disc offcut CAM, and tannery hide-region `ft²` yield / `4.60×` concentric-arc interlock packing / Zero-Fabrication BOM], **Wet-Molding Tooling & Gusset-Dart / Piping / Seam-Balance Studio** [`forming-mold-seam`: positive/negative buck-cavity compensation, biaxial corner wall-thinning w/ Test 4 override, presser-foot clearance, `20T`/`40T` press checks, turned-bag V-dart relief, wrapped piping inversion, and Cobra Class 4 `#277/#207` lockstitch vs hand saddle-stitch tension equilibrium], stitch lines, seam allowances, hide nesting) and **Unroll / Squish** 3D-to-2D surface flattening.
4. **`ASSEMBLY`** — Multi-body instance tree, Bill of Materials (BOM), **Non-Destructive Parametric Exploded Views (`G-11` #2)** (Auto-Explode, `auto`/`axial-z`/`radial` strategies, `0–100%` factor scrubbing, trace lines, bounded Undo/Redo, and guaranteed zero canonical STEP/BOM/CoM leakage), parallel-axis mass/CoM/inertia rollup, and XCAF STEP AP242 assembly export/import.
5. **`MACHINERY`** — 19 3D `SE(3)` mates & joints, exact B-Rep interference/clash detection, **Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Bench (`EQ-ASSY-006`/`EQ-ASSY-007`)** (Grashof 4-bar linkages, offset crank-sliders, radial disc cams with pressure-angle & undercut guards, ISO 898-1 bolted-joint preload/fatigue/thread-stripping & DIN 6885 shaft-keyway wind-up/crushing calculation bench with 1:1 SVG/DXF schematics & Markdown calc sheets), parametric sheet-metal bends & flat patterns (with empirical K-factor override), exact orthographic HLR 2D projections (`D-01`), **Dimensioned 2D Technical Drawings Phase 1 & 2 (`D-02` / `G-08`)** with simultaneously openable Sheet Format/Title Block and GD&T/DRO accordions, ISO/ANSI sheets, planar Section A-A, magnified Detail B (1:1 true-world dimensions), ISO 1101 / ASME Y14.5 GD&T FCFs & Datum Triangles `[A][B][C]`, bolt-circle centermarks, Bridgeport Series I DRO XY hole coordinate tables, ISO 286 tolerances, `A-07` Active Assembly BOM tables, deterministic multi-sheet 1:1 **PDF 1.4 (`'SJ Cad 1.8.0'`) / SVG / DXF**, **Interactive 3D PMI Viewport Annotations & Live `H-04` Tolerance Stack-Up Link (`mbd-3d-pmi` True Model-Based Definition)** with face-anchored viewport callouts, real-time orbit projection, click-to-highlight contributor variance, and `MMC`/`LMC` capability closure, and **Native ISO 10303-242 STEP AP242 Semantic PMI (`X-04`)** export.
6. **`HOROLOGY`** — Watch gear & pinion generators (involute and NIHS-20-02 epicycloidal), **Horology Chronometry Bench (`EQ-HORO-010`/`EQ-HORO-011`: mainspring barrel `1/3` arbor rule, `50%` annular occupancy, alloy yield & `HG-3` power reserve; balance–hairspring oscillator, exact Bessel `J_1` `219.54°` poise null & Phillips/Grossmann isochronism; acoustic timegrapher lift-angle/beat-error & Swiss lever escapement diagnostics; ISO 3159 / COSC Cat 1 & Cat 2 chronometry audit)**, **Watch-Case O-Ring Sealing & Automatic Winding Rotor Bench (`EQ-HORO-012`/`EQ-HORO-013`: axial caseback & radial crown-stem O-ring squeeze, thermal swell, extrusion blowout pre-screening & non-certification disclaimer; 3-region tungsten/gold/brass automatic rotor inertia, `5,000 g` ball-vs-sleeve pivot shock, and Magic-Lever / twin-reverser / unidirectional TPD coupled to mainspring barrel)**, jewel bearing press-fit seats, ISO 286 limits/fits, tolerance stack-up (`WC`/`RSS`/`Cp`/`Cpk`), gear-train kinematics, and turning/Swiss-type handoff packages.
7. **`CAM`** — Multi-axis milling toolpath generation (2.5D, 3-axis parallel/adaptive/rest/pencil, `3+2` indexed, 5-axis swarf & surfacing), **Multi-Setup Workholding & 3-Dialect CNC Probing / Bridgeport Edge-Finder Pickup (`EQ-CAM-012`/`EQ-CAM-013`: Kurt vise + parallels, custom soft jaws, 5C/ER collet, T-slot toe clamps, fixture plate, `SE(3)` `Op10 -> Op20` flip-ops, fixture keep-out wireframe overlay, Haas NGC Renishaw WIPS `G65 P9810–P9833` + LinuxCNC PathPilot `G38.2`/`G10 L20` w/ `7/7` safety back-plot, and `0`-G-code Bridgeport DRO pickup cards)**, **High-Speed Trochoidal / Adaptive Slot Milling, RCTF & Endmill Deflection / Altintas-Budak Chatter SLD (`EQ-CAM-014`/`EQ-CAM-015`: rubbing/clamp/corner-choke guards, stepped-shank deflection & SLD stability pockets, Haas NGC `G187 P1`, Tormach PathPilot `G64 P0.05`, `0`-G-code Bridgeport DRO sheets, `reference-default` vs tap-test `customFrf`, 1:1 SVG & 3D loop overlay)**, **2-Axis Turning, Swiss-Type Guide-Bushing & Live-Tooling C/Y-Axis Mill-Turn / Sub-Spindle CAM (`H-07` Phase 1 & 2 / `G-09`)** (OD/ID `G71`/`G70`, groove/part `G75`, constant-chip-area `G76`/`G32` threading, `X=2R` diameter mode, `G50`/`G96`/`G97`, C-axis polar interpolation `G112`/`G12.1`, axial bolt circles, radial cross-drilling, Y-axis `G17`/`G19` slotting, synchronized Swiss sub-spindle pick-off & Z-flip `G199`/`M213`/`G55`, Haas NGC / Fanuc 0i-TF / LinuxCNC PathPilot 15L posts + independent FK back-plot `6/6` & `8/8` safety), volumetric Tri-Dexel stock & collision simulation, and 8-dialect milling CNC post-processing.
8. **`INSPECT`** — User Parameters & Equations (`fx`), **Offline Virtual Machine Verifier (`Verify Machine`, `OR-15`)**, **Shop Calibration Profile** (Tests 1–6 + material compensation overrides), Surface QA (zebra stripes, curvature map, curvature comb, draft angle, deviation), and live Volume / Bounding Box / Mesh / Feature readouts.
9. **`EXPORT`** — ISO-10303-21 STEP (`AP203`/`AP214`/`AP242`) export, Tier-1 2D/3D Production Interchange (SVG, DXF, Clicker-Die, HPGL, STL, 3MF, Setup Sheets, Bridgeport DRO) with **Bidirectional Material Compensation (`OR-16`)** & Double-Compensation Guard, and Shop Output Folder selection.

### Toggleable Universal Hover-Help (`OR-14`)
- Hover over any button, tab, input, or control across all 9 ribbon tabs and workbench drawers to see a crisp dark technical tooltip card explaining its purpose, units, and shop caveats (`767` entries precached offline in `/knowledge/hover-help-v1.json`).
- Toggle Hover-Help **`ON` / `OFF`** anytime via the top-right **`?`** button, **`F1`**, or **`Shift+?`** (when not typing in a text field); press **`Escape`** to dismiss the active card immediately.

### Offline Virtual Machine Verifier (`OR-15`) & Bidirectional Material Compensation (`OR-16`)
- **Offline Machine Preflight (`INSPECT -> Verify Machine`):** Independently re-parses exported SVG, DXF, HPGL, Bridgeport DRO, Tajima `.DST`, STL, 3MF, STEP AP242, and `7`-dialect CNC G-code against `15` virtual machine profiles (`11` classes, including `0.019 mm` Elegoo Saturn 4 Ultra MSLA, CO₂ laser `DFM-L04` safety, `20T`/`40T` clicker presses, `>= 10 mm` casting-flask clearance, and 4/5-axis tilted-holder collision) — generating FIPS-180-4 SHA-256 certificates, 1:1 printable verification overlays, and 1-click calibration coupons completely offline.
- **Bidirectional Shrinkage & Expansion Advisor (`OR-16`):** Select from `60` material presets across `9` families (shrinking metals/resins/clays `S > 1`, expanding plasters/foams such as Hydrocal FGR-95 `+0.15% -> 0.9985×` `Scale DOWN`, stable materials, and anisotropic polymers) in **Mode A** (non-destructive export scaling) or **Mode B** (`SOLID -> Mold Comp` parametric feature). When an active Mode B `mold_compensation` feature is present in the tree, the **Double-Compensation Guard** automatically locks Mode A export scaling to `1.0000×` so parts are never accidentally double-scaled ($S^2$).

### FeatureManager Tree & Timeline Rollback
- Use the left **FeatureManager** tree to select, edit, or toggle suppression on individual features.
- Drag or click the **Timeline Rollback Bar** to inspect earlier history states or insert features mid-tree without losing downstream steps.

### Configurations, Design Tables & 31-Size Batch Export (`OR-05`)
- **Parametric Configuration Rows:** Open the **Configurations** tab inside the studio drawer to define named rows that override user parameters (for example waist size, buckle width, alloy shrink factor, or watch lug width) with full deterministic undo/redo and `.sjcad.json` persistence (`E-04`).
- **CSV Design Table Import/Export (`K-08`):** Import or export configuration tables as deterministic RFC 4180 LF-only CSV files so sizing spreadsheets round-trip cleanly with zero manual re-entry.
- **One-Click Multi-Size Batch Export:** Generate complete product families — such as the **31-size belt range** (US `26–60` + EU `70–130`, with automatic `1016 × 610 mm` laser tiling on oversized sizes `OR-10`, `0.00 mm` kerf clicker-die DXF `OR-02`, and hide nesting `L-04`) — in one off-thread worker pass (`P-13 = 0` leaks, `P-17 = 0` UI freezes). When a **Shop Output Folder** is connected (Chromium FSA), files write sequentially into the folder; otherwise SJ Cad downloads a single byte-deterministic `.zip` archive (`<= 256 MiB`).

---

## 3. Precision Profiles & Unit Switching

Canonical geometry is always computed in right-handed Z-up **IEEE-754 double-precision millimeters (`mm`)**. You can switch the global display unit selector freely between **`mm`**, **`µm`**, and **`in`** (`1 in = 25.4 mm` exact) at any time:

| Profile | B-Rep Modeling Tolerance | 2D/3D Solver Tolerance | Recommended For |
| :--- | :---: | :---: | :--- |
| **`horology`** | `1e-4 mm` (`0.1 µm`) | `1e-6 mm` | Watch wheels, pinions, escapements, mainplates, jewel seats |
| **`machining`** | `1e-3 mm` (`1 µm`) | `1e-5 mm` | CNC machined parts, assemblies, sheet metal, fixtures |
| **`leather`** | `5e-2 mm` (`0.05 mm`) | `1e-4 mm` | Bags, holsters, belts, straps, unrolled leather patterns |

> **CAM Post Output Units:** Changing the viewport display unit updates Machinery, Horology, and CAM toolpath/simulation inputs automatically without rounding drift, while **CAM Tab 3 (`G21 mm` / `G20 in`)** stays an explicit, independent machine-controller output switch so you never post inch code to a metric setup by mistake.

---

## 4. Vertical Shop Workflows

### A. Leathercraft (Surfacing, Unrolling, Stitching & Cutting)
1. **Parametric Goods, Specialty Multi-Ply Studio, Contoured Production Studio, Wet-Molding / Gusset-Dart / Seam-Balance Studio & Stitch Lines (`LEATHER` -> Leather Studio):** Generate belts, bifolds/wallets, watch straps, gussets, **Multi-Ply Specialty Construction** assemblies (*bombé* crowns, curved-mandrel neutral-axis stacks & closed `360°` jigs, drop-in negative-ease waterproof/Faraday bag liners, quilted panels, and Mystery Braid blanks), **Production Grading, Lacing & Hide Yield** packs (`production-grading-lacing`: contoured frustum belts with exact inner/outer stitch differentials & `phi > pi` AABB protection, commercial `US`/`EU` graded runs, compressed hardware fastener stackup & tear-out checks, `2-yard rule` edge-lacing splice schedules + kerf-compensated Archimedean spiral lace-disc offcut CAM, and tannery hide-region `ft²` yield with `4.60×` concentric-arc interlock packing, `220 mm` belly exclusion, & Zero-Fabrication BOM), and **Wet-Molding Tooling & Turned-Bag Seam Balance** sets (`forming-mold-seam`, `EQ-LEATH-016`/`EQ-LEATH-017`: positive/negative buck-cavity clearance, biaxial corner draw wall-thinning w/ Test 4 override, Cobra Class 4 presser-foot clearance, `20T`/`40T` platen tonnage checks, turned-bag corner V-dart relief & wrapped piping bias strips, and Cobra Class 4 lockstitch vs hand saddle-stitch tension equilibrium with `0.000 µm` `mm`/`µm`/`in` unit parity across all `3` linear inputs) with configurable pricking-iron pitch, exact `N_A === N_B` mating-seam parity, hole geometry/slant, edge margins, corner redistribution, seam allowances, and live 1:1 cut-list reports (`20T`/`40T` clicker tonnage, Cobra Class 4 BOM, `DFM-L04` laser safety fallback).
2. **3D-to-2D Flattening (`LEATHER` -> Unroll / Squish):**
   - Use **`UnrollSrf`** for developable surfaces (cylinders, cones, ruled gussets) with exact area & per-edge length error reports.
   - Use **`Squish`** for double-curved molded leather (holsters, wet-formed cases) with anisotropic along-backbone (`0°`) vs across-backbone (`90°`) material bias presets and a red/amber strain heatmap calibrated against Test 4.
3. **Hide Nesting:** Pack pattern pieces inside real hide outlines with defect-zone avoidance and grain-angle locking (`±1°`).
4. **Shop Cutting, Multi-Layer DFM & Multi-Machine Leather CAM (`LEATHER` -> Leather DFM & CAM / `EXPORT` -> Tier-1 Export):**
   - **3D Product Realism (`R14b`):** Preview coiled `buckled-loop` or 1:1 `flat-pattern` 3D leather belts paired with sculpted B-Rep cast buckles (`heel-bar`, `center-bar`, `roller`, `watch-tang`, `>= 2.0°` casting draft) across `17` tannery-authentic leather PBR swatches and `6` metallic hardware finishes, plus `Ø40 mm` sculpted watch cases seating the `HG-3` 17-jewel movement.
   - **19-Rule Leather & Stitch/Lace DFM (`OR-17`):** Validate 2- and 3-layer stacks (full-grain, top-grain, rigid/steel cores, technical liners), neutral-axis bend expansion, global `D1`–`D4` belt sizing, Cobra Class 4 needle/thread recommendations, 3D Darboux stitch & `316L` stainless-steel lace previews, and steel-core clearances (**`DFM-L01` `>= 2.0 mm`** nominal centerline vs **`DFM-ST-04` `>= 3.0 mm`** hole-edge needle-deflection envelope).
   - **LightBurn / CO2 Laser (`SVG`):** True 1:1 `mm` `viewBox`, closed paths, 8-layer semantic operations (`cut`, `overcut`, `stitch`, `skive`, `crease`, `core-placement`, `dry-hinge`, `hardware-backer`), calibrated kerf compensation (Test 1), a **hard `DFM-L04` zero-byte refusal** on any toxic/banned ply (PVC, Kydex, FKM, Gore-Tex ePTFE, Neoprene, G10/FR4, Poron XRD, spring steel), and an explicit HEPA + activated-carbon fume advisory on chrome-tanned hides.
   - **Clicker-Die Makers (`DXF`):** Clean `0.00 mm`-kerf `R12`/`R2000` true-arc/biarc DXF with named blade layers and exact `20-ton` / `40-ton` Herman Schwabe press-tonnage validation.
   - **Industrial Sewing / Pattern Tackers (Tajima `.DST`):** Exact `512`-byte header binary `.DST` export (`0.1 mm` balanced-ternary step resolution with `<= 0.10 mm` cumulative error diffusion and automatic multi-jump splitting) plus CNC clamp-jig DXF.
   - **Drag-Knife / Pen Plotters (`HPGL/PLT`):** Exact `40 plu/mm` coordinates with blade-offset swivel compensation.

### B. Industrial Machinery (Assemblies, Sheet Metal, HLR, DRO & Casting)
1. **Multi-Body Assemblies (`ASSEMBLY`):** Build instanced subassemblies, inspect BOM quantities and parallel-axis mass/CoM/inertia rollups, and exchange full hierarchy + colors via **XCAF STEP AP242**.
2. **Mates & B-Rep Clash (`MACHINERY`):** Solve up to 19 `SE(3)` mate types (coincident, concentric, distance, angle, tangent, rigid, planar, ball, slot, limits, rack-pinion, screw, and more) and run exact B-Rep interference checks (`0` false clashes at tangent contact).
3. **Sheet Metal & K-Factor (`MACHINERY`):** Create bent sheet-metal parts and flat patterns (`SVG`/`DXF`) with bend tangents and callouts. Enter your measured press-brake K-factor (Test 5) in the **K-Factor Override** field or your Shop Calibration Profile to clear the amber `reference-default` warning.
4. **Orthographic HLR, Dimensioned 2D Technical Drawings (`D-02` Phase 1 & 2), Native STEP AP242 Semantic PMI (`X-04`) & Bridgeport DRO (`MACHINERY` / `EXPORT`):** Export exact hidden-line-removed orthographic 2D views (`SVG`/`DXF`, `<= 1e-4 mm`), expand **Dimensioned 2D Technical Drawing Sheet (`D-02`)** AND **GD&T, Multi-Sheet & Bridgeport DRO (`D-02` Ph. 2)** simultaneously in `MACHINERY -> HLR` to configure shop-ready `ISO-A4`/`ISO-A3`/`ANSI-B`/`ANSI-C` multi-sheet drawing packs with planar **Section A-A**, **Detail B** (`Detail Magnification (× base scale)`, preserving 1:1 true-world dimension callouts), **ISO 1101 / ASME Y14.5 GD&T Feature Control Frames & Datum Triangles `[A][B][C]`**, bolt-circle centermarks, **Bridgeport Series I DRO XY Hole Coordinate Tables** (`0` G-code tokens, strict non-cut layer isolation), `ISO 286` tolerances, title blocks, and `Active Assembly` `A-07` BOM schedules as deterministic multi-sheet 1:1 **PDF 1.4 (`'SJ Cad 1.8.0'`)**, **SVG**, **DXF**, or **STEP AP242 + Semantic PMI (`X-04`)** (`<= 1e-9 mm` horology round-trip coexisting with CAx-IF GVP v4.6) exports.
5. **Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Bench (`MACHINERY -> HLR 2D Drawing -> Mechanisms, Cam & Bolted-Joint / Shaft-Keyway Bench`, `EQ-ASSY-006`/`EQ-ASSY-007`):** Switch the HLR Source selector to **`Mechanisms, Cam & Bolted-Joint / Shaft-Keyway Bench`** to reveal the contextual mechanism and machine-element controls (`Grashof 4-Bar Linkage`, `Offset Crank-Slider`, `Radial Disc Cam-Follower` [`cycloidal`, `harmonic`, `poly345`], and `Bolted Joint & Shaft-Keyway` with ISO 898-1 `8.8`/`10.9`/`12.9` bolt classes, dry vs moly lubrication `K`-factor over-yield guards, tapped-hole aluminum/steel thread-stripping checks, and DIN 6885 shaft wind-up & hub crushing governance, with `0.000 µm` `mm`/`µm`/`in` unit parity) to preview 1:1 schematics and export deterministic SVG/DXF profiles or Markdown calculation sheets.
6. **Resin Print & Investment Casting (`EXPORT`):** Export watertight `STL` or `3MF` meshes with fine chord tolerance (`<= 0.005 mm`) and apply your alloy's calibrated total linear scale factor `S_total` (Test 2) so finished metal castings hit nominal dimensions.

### C. Mechanical Horology (Gears, Jewels, ISO 286 & Turning Handoff)
1. **Watch Gears & Pinions (`HOROLOGY`):** Generate true involute (`<= 1e-5 mm` flank deviation) or NIHS-20-02 epicycloidal wheels and pinions down to `m = 0.05 mm`.
   - *Standards Notice:* Built-in epicycloidal parameters use open public approximations (`reference-default`) until you load a licensed normative table (`NIHSG-20-30` / `AFNOR NF S80-525`) at runtime in your local calibration settings.
2. **VDA 4955 Sub-Threshold Warnings (`H-06`):** Exports automatically inspect geometry and warn whenever features fall below `0.020 mm` (critical for watch tooth tips and micro-fillets sent to external CAD/CAM systems).
3. **Jewels, Fits & Tolerance Stacks (`HOROLOGY`):** Size jewel press-fit pockets (`0.010 mm` default interference), look up normative **ISO 286** hole/shaft limits (`H7`, `g6`, `f7`, `p6`, `1–500 mm`), and evaluate worst-case, RSS, `Cp`, and `Cpk` stack-ups.
4. **Gear-Train Kinematics, 2-Axis Turning / Swiss Lathe & Live-Tooling C/Y-Axis Mill-Turn CAM (`H-07` Phase 1 & 2) & Setup Sheets:** Sweep multi-stage gear trains and cam followers to verify exact ratios and zero overlap. For arbors, pinions, winding stems, and watch screws, open **`CAM -> Toolpaths -> 2-Axis Turning & Swiss-Type Lathe (H-07)`** to generate OD/ID rough/finish (`G71`/`G70`), grooving/parting (`G75`), single-point threading (`G76`/`G32`), Swiss guide-bushing Z-zone programs (`<= 3D` overhang), or select a **Mill-Turn / Sub-Spindle** strategy (`millturn-c-polar-hex`, `millturn-y-slot`, `millturn-subspindle`) to reveal contextual C/Y-axis & Swiss sub-spindle controls (emerald live-tool orientation quills, `G112`/`G12.1` polar flats, axial BCD, radial cross-drill, `G17`/`G19` Y-slots, `G199`/`M213`/`G55` synchronized pick-off), post Haas NGC / Fanuc 0i-TF / LinuxCNC PathPilot 15L G-code with verified `6/6` or `8/8` independent FK back-plot safety (observing the amber `reference-default` dry-run notice until a physical lathe/mill-turn center is configured), or export the **Turning Handoff Bundle** (exact STEP AP242 + JSON/Markdown setup sheet with datums and ISO 286 tolerances).
5. **Horology Chronometry Bench (`HOROLOGY -> Gears & Parts -> Chronometry Bench`, `EQ-HORO-010`/`EQ-HORO-011`):** Select **`Chronometry Bench`** in the Part Kind dropdown to reveal the contextual chronometry controls (`Caliber Preset` [`HG-3 18,000 vph`, `Wrist 28,800 vph`, `HG-3 High-Beat`, `Pocket 21,600 vph`, `Hi-Beat 36,000 vph`], `Mainspring Alloy` [`Nivaflex 45/5`, `Carbon Steel C1095`, `Elgiloy`], `Hairspring Curve` [`Phillips Overcoil`, `Flat Hairspring`], `Barrel ID` synced across `mm`/`µm`/`in` with `0.000 µm` parity, `Poise Offset (µm)`, `Beat Error (ms)`, and `Lift Angle (°)`). Evaluate off-thread in the Web Worker to inspect `1/3` arbor–barrel ratios, `50%` equal-area annular spring occupancy, bending-stress safety factors & alloy plastic-yield guards, dual-bounded power reserve (`>= 42 h`), exact Bessel `J_1` vertical poise curves (exhibiting the `219.54°` poise null and `+`/`-` sign reversal between `180°` and `270°`/`300°`), acoustic lift-angle amplitude sensitivity (`48°–54°`), beat-error pass/warn/fail badges, Swiss lever escapement draw/lock/drop parity, and full 7-criterion **ISO 3159 / COSC** Category 1 & Category 2 diagnostic audit readouts (with explicit `reference-default` provenance and non-accreditation notice).
6. **Watch-Case O-Ring Sealing & Automatic Winding Rotor Bench (`HOROLOGY -> Gears & Parts -> Case O-Ring & Automatic Rotor Bench`, `EQ-HORO-012`/`EQ-HORO-013`):** Select **`Case O-Ring & Automatic Rotor Bench`** in the Part Kind dropdown to reveal the contextual sealing and automatic-winding controls (`Bench Preset` [`200 m Dive Magic Lever`, `50 m Dress Twin Reverser`, `300 m Radial Crown-Stem`, `Unidirectional 90° Desk`, `Brass Stall & Extrusion Trap`], `Gland Type` [`Axial Caseback Gland`, `Radial Crown-Stem Gland`], `Elastomer` [`FKM Fluoroelastomer 70A`, `NBR Nitrile 70A`, `NBR Nitrile 60A (Soft)`, `EPDM 70A`, `Silicone VMQ 70A`], `Rotor Mass Alloy` [`Tungsten Alloy`, `18k Gold`, `Brass C360`], `Winding Architecture` [`Seiko Magic Lever`, `Bidirectional Twin Reverser`, `Unidirectional Freewheel`], `Pivot Bearing` [`7-Ball Ceramic/Steel Bearing`, `Jeweled Sleeve Bushing`], `Depth (m)`, and unit-synced `Cord Ø` & `Ext Gap` at `0.000 µm` `mm`/`µm`/`in` parity). Evaluate off-thread in the Web Worker to audit Poisson stretch thinning, ambient & `-30°C` cold squeeze, `+63°C` hot/swell fill, Gent/Lindley Hertzian contact stress, continuum extrusion blowout safety (`SF_ext`, decoupled analytical ATM screening tier + verbatim non-certification disclaimer), and composite automatic rotor mass/inertia, stall margin (`SF_wind`), `5,000 g` pivot shock safety (`SF_shock`), and pawl-skip/unidirectional effective turns-per-day (`TPD_eff`).

### D. Multi-Axis CAM & Mandatory Machine Safety
1. **Active Document Geometry vs Demo Fallback (`CAM`):**
   - `3d-parallel` and `5-axis-swarf` machine your **active visible document solid** directly.
   - If the document is empty — or if `5-axis-swarf` finds no conical, cylindrical, ruled-NURBS, or drafted flank faces on your solid — SJ Cad displays an explicit amber **Demo Fallback** badge rather than silently substituting geometry.
   - User-entered `stepover` values are honored directly up to the interactive pass-count cap; if a finer value would exceed the cap, an explicit warning and the effective stepover are shown.
2. **Stock, Gouge & Holder Collision Simulation (`CAM` Tab 2):** Inspect volumetric Tri-Dexel stock removal, verify `0` gouges, and check 5-axis holder/fixture clearances before posting code.
3. **Multi-Setup Workholding, CNC Probing & Bridgeport Edge-Finder Pickup (`CAM -> Toolpaths -> Workholding & Probing`):** Select **Workholding & Probing** to reveal the contextual fixture/probing controls (`Kurt D688 Vise`, `Soft Jaws`, `5C/ER Collet`, `Toe Clamps`, `Fixture Plate`), plan `Op10 -> Op20` flip-op datum transfers (`G54` -> `G55`, verifying right-handed `det(R)=+1` & exact Z-stackup clearance with fixture keep-out wireframes in the viewport), emit **Haas NGC Renishaw WIPS** (`G65 P9832..P9833`) or **LinuxCNC / PathPilot** (`G38.2` / `G10 L20`) probing routines validated by the `7/7` safety back-plot (`M05` spindle-stop interlock), or export **Bridgeport Series I** `0.200 in` / `Ø10.000 mm` edge-finder DRO pickup sheets (`OR-04`: strictly `0` G/M tokens).
4. **High-Speed Trochoidal / RCTF Slot Milling, Endmill Deflection & Altintas-Budak Chatter SLD (`CAM -> Toolpaths -> High-Speed Trochoidal, Deflection & Chatter SLD`, `EQ-CAM-014`/`EQ-CAM-015`):** Select **`High-Speed Trochoidal, Deflection & Chatter SLD`** in the Strategy dropdown to reveal the contextual high-speed milling controls (`Analysis Mode`, `Machine (FRF)` [`Haas Mini Mill`, `Tormach 1100MX`, `Bridgeport Series I Knee Mill`], `Tool Substrate` [`Solid Carbide (E = 600 GPa)`, `HSS / Cobalt (E = 210 GPa)`], `Apply Radial Chip-Thinning (RCTF)` toggle, and `0.000 µm` unit-synced `Slot Width`, `Slot Length`, `Corner Radius`, and `Tool Stickout` inputs across `mm`/`µm`/`in`). Generate off-thread trochoidal slot toolpath loops in the 3D viewport while checking straight-wall RCTF rubbing/servo-clamp interlocks, Law-of-Cosines internal corner-choke guards (`R_c` arc-feed throttling), stepped-shank cantilever endmill deflection & wall taper, spindle power/torque overload, and Altintas-Budak analytical chatter stability pockets (sweet-spot RPM + explicit `reference-default` FRF non-certification disclaimer until overridden by an owner tap test). Click **Emit High-Speed NC / DRO Sheet** to output safe-header **Haas NGC (`G187 P1`, `.nc`)**, **Tormach PathPilot (`G64 P0.05`, `.ngc`)**, or **Bridgeport Series I (`OR-04`, `.md`, strictly `0` forbidden G/M tokens)** dual `mm`/`in` manual DRO stepover sheets.
5. **8-Dialect Post-Processing (`CAM` Tab 3):** Post to **Haas NGC**, **LinuxCNC/PathPilot**, **GRBL**, **Mach3/4**, **Fanuc**, **Siemens Sinumerik**, **Heidenhain TNC**, or **HPGL/PLT**. Every program runs through an independent forward-kinematic back-plot check (`C-07`, verifying startup safety block, Z-first retracts, and tip-path parity).
6. **Mandatory 3-Stage CNC Commissioning Checklist (Before Cutting Metal):**
   - Never run freshly posted G-code straight into metal on an uncalibrated `reference-default` machine profile.
   - **Stage A (Spindle OFF):** Confirm `C-07` Back-Plot PASS in SJ Cad, load the `.nc`/`.ngc` file in controller Graphics preview, and verify `G54` work zero, `H<n>` tool length offsets, and soft-limit travel bounds.
   - **Stage B (Elevated Air-Cut):** Shift `G54` Z upward by `+50.00 mm` (or remove stock), engage `25%` rapid override, and step through header, tool change, helical entry, and first pass in **Single Block** with hand on Feed Hold / E-Stop.
   - **Stage C (Verification Coupon):** Run Measurement Kit **Test 6** (`50.00 × 50.00 mm` Al 6061-T6 boss + `Ø20.00 mm` bore) and confirm all four measured errors are **`<= 0.05 mm`** before marking your CNC profile `owner-calibrated`.

---

## 5. Shop Calibration Profile & Measurement Kit (Tests 1–6)

Open **`INSPECT` -> Shop Calibration** to manage your local `ShopCalibrationProfile` (`schemaVersion: '1.0.0'`). Profiles are stored locally in canonical `mm`, support 1-click JSON export/import for shop backups, never leak timestamps into deterministic manufacturing exports (`K-08`), and flip domain badges from amber `reference-default` to green `owner-calibrated` independently per domain.

Full step-by-step procedures and recording tables live in **[docs/architecture/MEASUREMENT-KIT.md](./architecture/MEASUREMENT-KIT.md)**:

| Test | Domain | Specimen & Instrument | Formula / Pass Criterion |
| :---: | :--- | :--- | :--- |
| **Test 1** | **Laser Kerf** | `3×` `50.00 × 50.00 mm` square plug (`P`) & cutout (`H`) cut at `0.00 mm` kerf; `0.01 mm` caliper | `K = (H - P) / 2`; per-side CAD offset = `K_avg / 2` (check `\|K_x - K_y\| <= 0.04 mm`) |
| **Test 2** | **Casting Scale Factor** | `2×` stepped `50.00 × 12.00 mm` test bar (`Ø6.00 mm` bore, `2°` draft) printed in castable resin & cast in target alloy | `S_total = L_cad / L_metal` (applied at STL/3MF export; bounded `[0.5, 2.0]`) |
| **Test 3** | **Leather Working Stretch** | `25 × 250 mm` strips (`150.00 mm` gauge marks) cut along (`0°`) & across (`90°`) backbone; `5/10/20 kg` load for `60 s` | `Stretch % = ((G_load - G_0) / G_0) × 100`; `Permanent Set % = ((G_set - G_0) / G_0) × 100` |
| **Test 4** | **Wet-Molding Limit** | `150 × 150 mm` veg-tan swatch with `10.00 × 10.00 mm` grid wet-formed over buck; `5×` loupe | `Safe Stretch % = ((d_max - d_0) / d_0) × 100` (sets `Squish` red/amber strain thresholds) |
| **Test 5** | **Sheet-Metal K-Factor** | `3×` `100.00 × 40.00 mm` blanks air-bent to `90.0° ± 0.5°`; caliper, radius gauges, angle finder | `BD = L_1 + L_2 - L_flat`; `BA = 2(R_in + T) - BD`; `K = ((BA / (π/2)) - R_in) / T` (`0.30–0.50` typical) |
| **Test 6** | **CNC Air-Cut & Al 6061 Coupon** | `65 × 65 × 15 mm` 6061-T6 billet: `50.00 × 50.00 mm` boss (`R = 3 mm`) + `Ø20.00 mm` bore; `0.001 mm` micrometer & bore gauge | Stage B air-cut `PASS` + `max(\|Boss err\|, \|Bore err\|) <= 0.05 mm` required to unlock `owner-calibrated` CNC status |

---

## 6. Keyboard Shortcuts & Troubleshooting

### Global Shortcuts
| Shortcut | Action |
| :--- | :--- |
| **`Ctrl+S` / `Cmd+S`** | Save `.sjcad.json` document (in-place overwrite when opened/saved via FSA) |
| **`Ctrl+Z` / `Cmd+Z`** | Undo last command |
| **`Ctrl+Y` / `Cmd+Shift+Z`** | Redo command |
| **`F1` / `Shift+?`** | Toggle Universal Hover-Help (`OR-14`) `ON` / `OFF` |
| **`Escape`** | Dismiss Hover-Help card / close active workbench drawer / PropertyManager / cancel active sketch tool |

### Active 2D Sketch Shortcuts
| Key | Tool / Action |
| :--- | :--- |
| **`S`** | Select |
| **`L`** | Line |
| **`R`** | Rectangle |
| **`C`** | Circle |
| **`A`** | Arc |
| **`P`** | Point |
| **`D`** | Dimension |
| **`X`** | Toggle construction geometry |
| **`N`** | Align camera normal to sketch plane |
| **`Enter`** | Commit active spline |
| **`Delete` / `Backspace`** | Delete selected sketch entities |

### Troubleshooting
- **"SharedArrayBuffer is not defined" or Offline PWA won't install:** Make sure you opened SJ Cad via `http://127.0.0.1:4173/` (or `https://`) served by `scripts/serve-dist.mjs` (or `npm run dev`), which sends `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. Opening `index.html` via `file://` or plain HTTP over a LAN IP is blocked by browser security rules.
- **Missing production build error when starting `scripts/serve-dist.mjs`:** Run `npm run build` first so `packages/app/dist/index.html` exists.
- **Stale cached version after upgrading:** Reload once while online; the content-hashed Service Worker (`sjcad-precache-<hash>`) activates automatically and purges previous caches.
- **Autosave recovery notice on startup:** If browser storage contained a corrupted draft, SJ Cad clears the corrupted autosave automatically, loads a clean starter document, and displays a non-crashing alert banner.
- **WebGL status warning or blank viewport:** Ensure hardware acceleration (WebGL2) is enabled in Chromium (`chrome://gpu`) and that no browser extension blocks WebGL contexts.
