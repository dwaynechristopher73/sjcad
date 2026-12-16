# SJ Cad (`v1.21.0`)

**SJ Cad** is a local-first, browser-based parametric 3D CAD/CAM platform powered by Open CASCADE Technology (`occt-wasm@5.18.6-sjcad.3`), running entirely client-side with zero required cloud account and full offline PWA support — complete with toggleable universal **Hover-Help (`OR-14`)**, an **Offline Virtual Machine Accuracy & Preflight Verifier (`OR-15`)**, a **Bidirectional Material Shrinkage/Expansion Advisor (`OR-16`)** with native isotropic & anisotropic `gp_GTrsf` parametric `mold_compensation` & Double-Compensation Guard, **Configurations & Design Tables (`G-11` #1)**, **Non-Destructive Parametric Assembly Exploded Views (`G-11` #2)**, **3D Sketch & Spatial Guide Curves (`G-11` #3)**, **Direct Face Edit (`G-11` #4 — `4/4` `G-11` closed!)**, **Multi-Ply Specialty Leather Construction Studio & 1:1 Cut-List CAM Engine (`EQ-LEATH-012`/`EQ-LEATH-013`)**, **Leathercraft Contoured Frustum & Graded Belt/Strap Production Studio, Hardware Fastener Stackup, Edge-Lacing / Archimedean Spiral-Disc Offcut CAM & Tannery Hide-Region Yield (`ft²`) / Zero-Fabrication Shop BOM (`EQ-LEATH-014`/`EQ-LEATH-015`)**, **Leathercraft Wet-Molding Tooling Compensation & Cased-Hide Wall-Thinning (`EQ-LEATH-016`) + Turned-Bag Gusset Corner-Dart Relief, Wrapped Piping Inversion & Cobra Class 4 / Saddle-Stitch Seam Tension Balance (`EQ-LEATH-017`)**, **Leathercraft Zipper-Channel & Curved-Corner Tape/Teeth-Jam Mechanics (`EQ-LEATH-018`) + Rolled-Handle Core-Wrap, Arch-Bend & D-Ring / Box-X Strap-Chape Load-Path Mechanics (`EQ-LEATH-019`)**, **Industrial Machinery Planar Mechanism Kinematics (Grashof 4-Bar, Offset Crank-Slider, Radial Disc Cam-Follower — `EQ-ASSY-006`) & Bolted-Joint / Shaft-Keyway Torque-Deflection Bench (`EQ-ASSY-007`)**, **Helical Compression/Torsion Springs (`EQ-ASSY-008`: Wahl/Bergsträsser, exact Euler–Haringx buckling, surge, Gerber/Goodman/Soderberg/Basquin fatigue, wrong-way unwind & arbor-bind guards) & Almen–Laszlo Belleville Conical Disc-Spring Stack Bench (`EQ-ASSY-009`: zero-rate plateau, snap-through, cyclic bottoming, parallel-stack friction hysteresis, 1:1 SVG schematics & deterministic calc sheets)**, **Multi-Setup Workholding & 3-Dialect CNC Probing / Bridgeport Series I Edge-Finder Pickup Cycles (`EQ-CAM-012`/`EQ-CAM-013`: 5 shop fixtures, `SE(3)` `Op10 -> Op20` flip-op datum transfer `det(R)=+1`, Haas NGC Renishaw WIPS `G65 P9810–P9833` + PathPilot `G38.2`/`G10 L20` w/ `7/7` safety back-plot, and `0`-G-code Bridgeport DRO pickup cards)**, **High-Speed Trochoidal / Adaptive Slot Milling, Radial Chip-Thinning Factor (`RCTF`) & Internal Corner Engagement Guard (`EQ-CAM-014`) + Stepped-Shank Cantilever Endmill Deflection & Altintas-Budak Analytical Regenerative Chatter Stability Lobe Diagram (`SLD`) (`EQ-CAM-015`: Haas NGC `G187 P1`, Tormach PathPilot `G64 P0.05`, `0`-G-code Bridgeport DRO sheets, `reference-default` vs tap-test `customFrf`, 1:1 SVG & 3D loop overlay)**, **Horology Chronometry Bench (`EQ-HORO-010`/`EQ-HORO-011`) & Watch-Case O-Ring Gland Sealing / Automatic Winding Rotor & Magic-Lever Bench (`EQ-HORO-012`/`EQ-HORO-013`: axial caseback & radial crown-stem O-ring squeeze/thermal-swell/extrusion pre-screening + 3-region tungsten/gold/brass automatic rotor inertia, `5,000 g` pivot shock, Magic-Lever / twin-reverser / unidirectional TPD coupled to mainspring barrel)**, **Dimensioned 2D Technical Drawings Phase 1 & 2 (`D-02` / `G-08` closed!: ISO 1101 / ASME Y14.5 GD&T FCFs, Datum Triangles `[A][B][C]`, Multi-Sheet Zero-Dep 1:1 PDF 1.4 `'SJ Cad 1.8.0'`, Bolt-Circle Centermarks & Bridgeport Series I DRO XY Hole Coordinate Tables)**, **Native ISO 10303-242 STEP AP242 Semantic PMI (`X-04` closed!) + Interactive 3D PMI Viewport Annotations & Live `H-04` Tolerance Stack-Up Link (True Model-Based Definition, `0` extra WebGL draw calls, `<= 1e-9 mm` single-source MBD parity)**, **2-Axis Turning, Swiss Guide-Bushing & Live-Tooling C/Y-Axis Mill-Turn / Sub-Spindle CAM (`H-07` Phase 1 & 2 / `G-09` closed!)**, and a synchronized `89`-equation **Platform & Science Manual (`OR-18`)**. It is engineered for real-world manufacturing across three demanding shop verticals:

1. **Leathercraft & Soft Goods** — NURBS surfacing, developable `UnrollSrf` and double-curved `Squish` flattening with strain maps, **Multi-Ply Specialty Leather Construction Studio** (*bombé* raised straps, curved-mandrel straps w/ neutral-axis $\Delta L$ & closed `360°` jigs, drop-in waterproof/Faraday bag liners, quilted panels, Mystery Braid blanks) & 1:1 Cut-List CAM Engine (`20T`/`40T` clicker tonnage, Cobra Class 4 BOM), **Contoured Frustum & Graded Belt/Strap Production Studio** (concentric-arc inner/outer stitch differentials, commercial `US`/`EU` graded size runs, hardware fastener compression/clinch/tear-out stackup, `2-yard rule` edge-lacing splice schedules & kerf-compensated Archimedean spiral lace-disc offcut CAM, and tannery hide-region `ft²` yield / `4.60×` concentric-arc interlock packing / Zero-Fabrication BOM), **Wet-Molding Tooling & Gusset-Dart / Piping / Seam-Balance Studio (`EQ-LEATH-016`/`EQ-LEATH-017`)** (positive/negative buck-cavity clearance, biaxial corner wall-thinning w/ Test 4 override, presser-foot clearance, `20T`/`40T` press checks, turned-bag V-dart relief, wrapped piping inversion, and Cobra Class 4 `#277/#207` lockstitch vs hand saddle-stitch equilibrium), **Zipper-Channel, Curved-Corner Tape & Rolled-Handle / D-Ring Box-X Chape Studio (`EQ-LEATH-018`/`EQ-LEATH-019`)** (recessed zipper windows, Cobra Class 4 presser-foot corridor & `sliderWindowClearanceMm`, curved zip-around inner inter-tooth jam & inner-tape buckling, 180° neutral-axis end-tab folds, rolled-handle core-wrap blank width & arch underside buckling, D-ring lateral clearance/bearing crush & Box-X/Double-Bar postage-stamp perforation tear-out w/ 4 closed CCW/CW 1:1 patterns), sculpted 3D belts & cast buckles (`R14b`), `17` tannery-authentic PBR leather swatches, embedded 14-volume + 19-DFM-rule Leathercraft & Stitch/Lace Knowledge Engine (`OR-17`) with hard `DFM-L04` CO₂ laser toxic-fume refusal, Tajima `.DST` embroidery export, and 2D irregular hide nesting.
2. **Industrial Machinery** — Parametric multi-body parts, hierarchical assemblies, 19 3D mate/joint types, exact B-Rep interference checking, **Planar Mechanism Kinematics (Grashof 4-Bar, Offset Crank-Slider, Radial Disc Cam-Follower — `EQ-ASSY-006`) & Bolted-Joint / Shaft-Keyway Torque-Deflection Bench (`EQ-ASSY-007`)**, **Helical Compression/Torsion Springs (`EQ-ASSY-008`) & Almen–Laszlo Belleville Conical Disc-Spring Stack Bench (`EQ-ASSY-009`)**, sheet-metal bend-allowance flat patterns, orthographic HLR projections, Bridgeport DRO coordinate sheets, and casting shrink-scaled STL/3MF export.
3. **Mechanical Horology** — Micron-precision (`0.1 µm` kernel / `1 µm` manufacturing) watch gears (NIHS-20-02 epicycloidal & true involute), sculpted `Ø40 mm` watch cases paired with curved-bridge `HG-3` 17-jewel movements, **Horology Chronometry Bench** (mainspring barrel torque & power-reserve sizing, balance–hairspring oscillator, Bessel `J_1` poise null at `219.54°`, acoustic timegrapher lift-angle/beat-error & Swiss lever escapement audit, and ISO 3159 / COSC Cat 1 & Cat 2 chronometry evaluation), **Watch-Case O-Ring Gland Sealing & Automatic Winding Rotor Bench** (axial caseback & radial crown-stem O-ring squeeze/thermal-swell/extrusion pre-screening + tungsten/gold/brass automatic rotor inertia, `5,000 g` ball-vs-sleeve pivot shock, and Magic-Lever / twin-reverser / unidirectional TPD), ISO 286 limits/fits, jewel bearing seats, tolerance stack-up (`WC`/`RSS`/`Cp`/`Cpk`), kinematic gear trains, and turning/Swiss-type STEP AP242 handoff bundles.

For day-to-day shop operation, calibration tests, and shortcuts, see **[docs/USER-GUIDE.md](./docs/USER-GUIDE.md)**.
For the complete **Platform & Science Manual** (full architecture, governing mathematical derivations for every calculation, physical root-cause playbooks, and executable CI calculation audit), see **[docs/manual/README.md](./docs/manual/README.md)** — or open `/manual.html` (`http://127.0.0.1:4173/manual.html`) offline after building.

---

## Quickstart

**Prerequisites:** Node.js `>= 22.0.0` and a modern WebGL2 browser (Chromium recommended for native File System Access API and installable PWA file handlers).

```bash
# 1. Install dependencies
npm install

# 2. Build the production browser workbench
npm run build

# 3. Serve locally with mandatory COOP/COEP isolation headers (default http://127.0.0.1:4173/)
npm run start
# Optional flags via script: node scripts/serve-dist.mjs --port 4173 --host 127.0.0.1 --open
```

For live hot-reload development:

```bash
npm run dev
```

### Offline PWA Installation
1. Open `http://127.0.0.1:4173/` in Chromium.
2. Click the browser address-bar **Install SJ Cad** icon to install as a standalone desktop app.
3. Once installed, the built-in Service Worker precaches the application shell, Web Worker, OCCT WASM kernel, and raster icons so SJ Cad runs and exports manufacturing files 100% offline with zero external network requests.

> **LAN / Remote Access Note:** Plain HTTP over non-loopback LAN IPs (for example `--host 0.0.0.0`) is not a Chromium Secure Context; Service Worker, `SharedArrayBuffer`, and File System Access API require `127.0.0.1`/`localhost` or HTTPS (reverse proxy, Tailscale HTTPS, or `mkcert`).

---

## Workbench Overview (9 Tabs)

| Tab | Capabilities |
| :--- | :--- |
| **`SOLID`** | Parametric primitives, extrude/revolve/cut, fillet/chamfer/shell/boolean, **Direct Face Edit (`G-11` #4: Offset, Move Translate/Rotate, Delete & Heal)**, isotropic & native anisotropic `gp_GTrsf` parametric `Mold Comp` (`OR-16`), datum planes & axes, linear/circular patterns, mirror, loft & sweep with guide curves, solid tools, deterministic undo/redo |
| **`SKETCH`** | 2D parametric constraint sketcher (21 constraint types including symmetric, collinear, G2 continuity), lines/arcs/circles/ellipses/slots/polygons/splines, offset/trim/extend/fillet/mirror/pattern/project/text, sparse Dogleg solver, DCEL profile detection, and **3D Sketch (`G-11` #3)** spatial lines/polylines/arcs/splines/helices/curves-on-surface driving `Sweep` spines & auxiliary guide rails |
| **`LEATHER`** | Leather Studio (belts, wallets, watch straps, gussets, **Multi-Ply Specialty Construction Studio**, **Contoured Frustum & Graded Belt/Strap Production, Fastener Stackup, Edge-Lacing / Spiral-Disc CAM & Hide-Region Yield / BOM**, **Wet-Molding Tooling Compensation & Gusset-Dart / Wrapped Piping / Cobra Class 4 Seam-Balance Studio**, **Zipper-Channel, Curved-Corner Tape & Rolled-Handle / D-Ring Box-X Chape Studio**, stitch lines, seam allowances, hide nesting) and 3D-to-2D Unroll / Squish flattening with anisotropic stretch presets and strain heatmaps |
| **`ASSEMBLY`** | Multi-body instance hierarchy, BOM rollup, **Non-Destructive Parametric Exploded Views (`G-11` #2)** with trace lines & canonical STEP isolation, parallel-axis mass/CoM/inertia properties, XCAF STEP AP242 export/import, 500-part instanced rendering |
| **`MACHINERY`** | 19 3D `SE(3)` mates & joints, exact B-Rep clash detection, **Planar Mechanism Kinematics (Grashof 4-Bar, Offset Crank-Slider, Radial Disc Cam-Follower — `EQ-ASSY-006`) & Bolted-Joint / Shaft-Keyway Torque-Deflection Bench (`EQ-ASSY-007`)**, **Helical Compression/Torsion Springs (`EQ-ASSY-008`) & Almen–Laszlo Belleville Conical Disc-Spring Stack Bench (`EQ-ASSY-009`)**, sheet-metal bend/flat patterns with custom K-factor override, exact orthographic HLR 2D projections, **Dimensioned 2D Technical Drawings (`D-02` Phase 1 & 2 / `G-08`: multi-view ISO/ANSI sheets, planar sections, magnified detail views, ISO 1101 / ASME Y14.5 GD&T FCFs & Datum Triangles `[A][B][C]`, bolt-circle centermarks, Bridgeport Series I DRO XY hole coordinate tables, ISO 286 tolerances, title blocks, `A-07` BOM tables, zero-dep multi-sheet 1:1 PDF 1.4 `'SJ Cad 1.8.0'` / SVG / DXF)**, **Interactive 3D PMI Viewport Annotations & Live `H-04` Tolerance Stack-Up Link (True MBD)**, and **Native STEP AP242 Semantic PMI (`X-04`)** export |
| **`HOROLOGY`** | Watch gear generators (`m = 0.05–10 mm` involute & NIHS-20-02 epicycloidal), **Horology Chronometry Bench (`EQ-HORO-010`/`EQ-HORO-011`: mainspring barrel `1/3` arbor rule, `50%` occupancy, alloy yield & `HG-3` power reserve; balance–hairspring oscillator, exact Bessel `J_1` `219.54°` poise null & Phillips/Grossmann isochronism; acoustic lift-angle/beat-error & Swiss lever escapement diagnostics; ISO 3159 / COSC Cat 1 & Cat 2 audit)**, **Watch-Case O-Ring Gland Sealing & Automatic Winding Rotor Bench (`EQ-HORO-012`/`EQ-HORO-013`: axial caseback & radial crown-stem O-ring squeeze/thermal-swell/extrusion pre-screening + 3-region tungsten/gold/brass automatic rotor inertia, `5,000 g` pivot shock, Magic-Lever / twin-reverser / unidirectional TPD)**, VDA 4955 `< 0.020 mm` sub-threshold warnings, jewel bearing seats & ISO 286 limits/fits, tolerance stack-up, gear-train kinematics, `H-07` turning handoff |
| **`CAM`** | Native 2.5D, 3-axis parallel/adaptive/rest/pencil, `3+2` indexed, and 5-axis simultaneous swarf/surfacing toolpaths on active document solids, **Multi-Setup Workholding & 3-Dialect CNC Probing / Bridgeport DRO Pickup (`EQ-CAM-012`/`EQ-CAM-013`: Kurt vise, soft jaws, 5C/ER collet, toe clamps, fixture plate, `SE(3)` `Op10 -> Op20` flip-ops, Haas NGC Renishaw WIPS `G65 P9810–P9833`, PathPilot `G38.2`/`G10 L20`, `7/7` probing safety back-plot, and `0`-G-code Bridgeport edge-finder pickup cards)**, **High-Speed Trochoidal / Adaptive Slot Milling, RCTF & Endmill Deflection / Altintas-Budak Chatter SLD (`EQ-CAM-014`/`EQ-CAM-015`: rubbing/clamp/corner-choke guards, Kienzle force & stepped-shank deflection, Haas NGC `G187 P1`, Tormach PathPilot `G64 P0.05`, `0`-G-code Bridgeport DRO sheets, `reference-default` vs tap-test `customFrf`, 1:1 SVG & 3D loop overlay)**, **2-Axis Turning, Swiss Guide-Bushing & Live-Tooling C/Y-Axis Mill-Turn / Sub-Spindle CAM (`H-07` Phase 1 & 2 / `G-09`: `G71`/`G70`/`G75`/`G76`/`G32`, `X=2R`, `G50`/`G96`/`G97`, polar `G112`/`G12.1`, Y-axis `G17`/`G19` slots, Swiss sub-spindle `G199`/`M213`/`G55`, Haas/Fanuc/LinuxCNC posts + independent `6/6` & `8/8` FK back-plot)**, volumetric Tri-Dexel stock & holder collision simulation, 8-dialect milling CNC post-processors with FK back-plot |
| **`INSPECT`** | User parameters & equations (`fx`), **Offline Virtual Machine Verifier (`OR-15`)**, Shop Calibration Profile (`MEASUREMENT-KIT.md` Tests 1–6 + material compensation overrides), Surface QA (zebra, curvature, comb, draft, deviation), and live mass/B-Rep properties |
| **`EXPORT`** | Exact ISO-10303-21 STEP (`AP203`/`AP214`/`AP242`), Tier-1 2D/3D production interchange (SVG, DXF, Clicker-Die, HPGL, STL, 3MF, Setup Sheets, Bridgeport DRO) with **Bidirectional Material Compensation (`OR-16`)** & Double-Compensation Guard, and Shop Output Folder selection |

---

## Shop-Ready Manufacturing Outputs

| Format / Output | Target Equipment & Software | Key Standards & Features |
| :--- | :--- | :--- |
| **1:1 Technical Drawing PDF 1.4 / SVG / DXF (`D-02`)** | Machine shops, print rooms, fabrication & QC inspection | Zero-dep `72/25.4` pt/mm multi-sheet PDF 1.4 (`'SJ Cad 1.8.0'`, `<= 1e-4 mm`), ISO-A4/A3 & ANSI-B/C sheets, 3/4-view orthographic, planar Section A-A, magnified Detail B (1:1 true dims), ISO 1101 / ASME Y14.5 GD&T FCFs & Datum Triangles `[A][B][C]`, bolt-circle centermarks, Bridgeport Series I DRO XY hole tables (`0` G-code, non-cut layer isolation), ISO 286 tolerances, title blocks, `A-07` BOM tables |
| **SVG (1:1 true scale)** | LightBurn, RDWorks, Inkscape, laser cutters | Real-world `mm` `viewBox`, closed paths, color/layer-coded operations (`cut`, `score`, `engrave`, `stitch`, `pen`, `knife`, `crease`), kerf compensation |
| **DXF (`R2000` / `R12`)** | Steel-rule clicker die makers, plasma/waterjet, plotters, CAD | True arcs/circles/polylines/biarcs, named operation layers, clicker-die blade rules, kerf offset |
| **HPGL / PLT (`40 plu/mm`)** | Drag-knife & pen plotters | Exact `40 plu/mm` scale, drag-knife blade-offset corner overcut/swivel compensation |
| **STEP (`AP203`/`AP214`/`AP242` + Semantic PMI `X-04`)** | Fusion 360, Mastercam, FreeCAD, SolidCAM, CNC & Swiss turners | Exact B-Rep solids, XCAF assembly hierarchy, native ISO 10303-242 semantic PMI/GD&T (`X-04`, `<= 1e-9 mm` round-trip) coexisting with CAx-IF geometric validation properties (`X-02`), canonical deterministic bytes (`K-08`), companion setup sheets (`JSON`/`MD`) |
| **STL & 3MF** | DLP/MSLA resin printers, FDM/SLS, investment casting | Watertight chord-tolerance mesh control, alloy total casting shrinkage scale factor (`S_total`) |
| **Bridgeport DRO Setup Sheet** | Manual knee mills & rotary tables | Hole/feature coordinate tables (`mm`/`in`), WCS datums, tooling & tolerance notes |
| **Tajima `.DST` Binary** | Industrial sewing & pattern-tacking machines (Juki AMS, Brother BAS, Tajima) | Exact `512`-byte ASCII header, `0.1 mm` balanced-ternary coordinates with residual error diffusion (`<= 0.10 mm` cumulative drift), automatic multi-jump splitting, CNC clamp-jig DXF |
| **CNC G-Code (8 Dialects)** | **Haas NGC**, **LinuxCNC/PathPilot**, GRBL, Mach3/4, Fanuc, Siemens Sinumerik, Heidenhain TNC, HPGL/PLT | Safe startup headers, Z-first retracts, true `G2`/`G3` arcs, `4dp` formatting, independent FK back-plot safety audit |

---

## Domain Precision Profiles

Canonical kernel geometry is stored strictly in right-handed Z-up **IEEE-754 double-precision millimeters (`mm`)**. Viewports, panels, and exports switch cleanly between `mm`, `µm`, and `in` (`25.4 mm/in` exact) without rewriting canonical storage.

| Profile | B-Rep Modeling Tolerance | 2D/3D Solver Tolerance | Primary Use Case |
| :--- | :---: | :---: | :--- |
| **`horology`** | `1e-4 mm` (`0.1 µm` kernel / `1 µm` shop) | `1e-6 mm` | Mechanical watch movements, gears, escapements, jewel seats |
| **`machining`** | `1e-3 mm` (`1 µm` kernel / `10 µm` shop) | `1e-5 mm` | Industrial machinery, fixtures, multi-axis CNC parts |
| **`leather`** | `5e-2 mm` (`0.05 mm`) | `1e-4 mm` | 3D leather goods, unrolled 2D patterns, stitch & cut lines |

---

## Verification, Benchmarks & Known Limits

```bash
# Full verification: 7-package typecheck, ESLint, unit/property tests, build, Brotli bundle gate, Playwright E2E
npm run verify

# Desktop benchmark suite & regression check
npm run bench -- --check-regression

# Headed Chromium hands-on visual verification (requires desktop display)
npm run test:handson
```

- **Verified Scorecard (`docs/benchmarks/SCORECARD.md`):** **`109 / 112`** measured at **`v1.21.0`** (`d3f2c2a` / `92951e2`; **`108/108` non-gap measured**: **`81/83` Parity PASS incl. Leathercraft Zipper-Channel & Curved-Corner Tape/Teeth-Jam Mechanics + Rolled-Handle Core-Wrap, Arch-Bend & D-Ring / Box-X Strap-Chape Load-Path Mechanics [`EQ-LEATH-018`/`EQ-LEATH-019`] + Helical Compression/Torsion Springs & Almen–Laszlo Belleville Conical Disc-Spring Stack Bench [`EQ-ASSY-008`/`EQ-ASSY-009`] + High-Speed Trochoidal / RCTF Slot Milling, Endmill Deflection & Altintas-Budak Chatter SLD [`EQ-CAM-014`/`EQ-CAM-015`] + Leathercraft Wet-Molding Tooling Compensation & Gusset-Dart / Wrapped Piping / Cobra Class 4 Seam-Balance Studio [`EQ-LEATH-016`/`EQ-LEATH-017`] + Horology Watch-Case O-Ring Gland Sealing & Automatic Winding Rotor / Magic-Lever Bench [`EQ-HORO-012`/`EQ-HORO-013`] + Industrial Machinery Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Bench [`EQ-ASSY-006`/`EQ-ASSY-007`] + Leathercraft Contoured Frustum, Graded Belt/Strap, Fastener Stackup, Edge-Lacing / Spiral-Disc CAM & Hide-Region Yield / BOM [`EQ-LEATH-014`/`EQ-LEATH-015`] + Horology Chronometry Bench [`EQ-HORO-010`/`EQ-HORO-011`] + Multi-Setup Workholding & 3-Dialect CNC Probing / Bridgeport DRO Pickup + Multi-Ply Specialty Leather Construction Studio & 1:1 Cut-List CAM + `X-04 = 1e-9 mm PASS` + Interactive 3D PMI MBD & Live `H-04` Stack-Up Link + `H-07` Phase 2 Mill-Turn/Sub-Spindle** + **`25/25` Lead Score `100%`** + `1` report-only `A-04`, `1,454` Vitest, `63` E2E, `OR-14` `787` entries, `OR-18` `89` `EQ-*`, `Q-04` **`10.11 s` bench (`10,113 ms`) / `10.35 s` cold / `10.10 s` warm `< 10.60 s` watch / `< 10.80 s` target** across `648` files / `10` groups, **`121`-shard `133`-module `100%` live 2-vCPU CI `Q-01`** [`49706073630`: `121/121 <= 29.83 min` with live POSIX `shardStats`, **`108,963` mutants**, `0` timeouts, `0` desktop fallbacks, `0` runtime errors, **`55.70%` combined** (`+0.36 pp`; `@sjcad/kernel` `60.64%`, `@sjcad/interchange` `51.66%`, **`@sjcad/leather` `51.22%` `+1.83 pp`**, `@sjcad/horology` `67.60%`, `@sjcad/assembly` `71.48%` passing new `67%` floor, `@sjcad/cam` `51.88%`), `6/6` ratcheted floors `60/50/47/65/67/49` PASS], `Q-05` `151/151` Layer 2 PASS across `01`–`35`, **`P-18 = 486,207 B <= 488,500 B` Stretch / `<= 490,000 B` Target** [`13,793 B` reserve vs `500,000 B` across `3` `.js` assets; `4,633,543 B` `+0 B` frozen WASM `5.18.6-sjcad.3`], **`P-01 = 353.100 ms <= 360 ms` Stretch**, **`P-07 = 446.162 ms <= 475 ms`**, **`P-11 = 0.970 ms <= 1.00 ms` Watch** on default XWayland bench [`0.360 ms` paired native Wayland `auto`], `25/25` desktop regression PASS vs `v1.20.0` (`4c0fd03`), `S-05` `2.667 ms` / `S-06` `6.109 ms` [`n=21`], with **`F-02 = 98.09%`** [`1,692/1,725`, `0` crashes] and **`X-05 = 98.20%`** [`982/1,000`, `healed = 11`, `00000533 PASS`, `0` WASM crashes, `4` `MODEL_TIMEOUT_60S`, `0` leaks] honestly reported under Owner-Approved `ADR 021` §7 / `ADR 044` external-corpus disposition, leaving strictly `3` unmeasured permanent non-software `DECLARED-GAP` rows; `G-08`, `G-09`, `G-11` `4/4` & `X-04` ALL closed!).
- **Bundle Budget (`P-18`):** Strictly `<= 500 KB` Brotli `q=11` application JavaScript across `3` `.js` assets and `<= 5.0 MB` Brotli `q=11` OCCT WASM (`dist/sw.js < 5 KB`).
- **Shop Calibration Defaults (`reference-default`):** Out-of-the-box laser kerf, investment-casting scale factors, leather stretch limits, sheet-metal K-factors, and CNC machine envelopes are conservative reference defaults until measured on your physical shop equipment using **[docs/architecture/MEASUREMENT-KIT.md](./docs/architecture/MEASUREMENT-KIT.md)** (Tests 1–6) and saved in the local Shop Calibration Profile.
- **Honest Declared Gaps (`4` permanent non-software `DECLARED-GAP`):** 2,000–10,000 part assemblies under browser `wasm32` memory caps (`A-04`), rigid-body physics dynamics (`A-09`), proprietary formats such as SLDPRT/F3D/Parasolid/DWG (`X-12`), and physical shop cut accuracy (`C-11` — verified via Measurement Kit Test 6).

---

## License

**No public open-source license has been declared for SJ Cad yet — all rights are reserved to the repository owner until an SPDX license is selected.**

Third-party runtime dependencies retain their respective upstream licenses:
- **`occt-wasm` / Open CASCADE Technology (OCCT):** `LGPL-2.1-only` with the Open CASCADE Exception
- **`Three.js`:** `MIT`
- **`clipper2-ts`:** `BSL-1.0`
