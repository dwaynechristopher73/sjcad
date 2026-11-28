# Layer 2 Hands-On Visual Verification Report — Wave 9 Phase 9B Track C (`W9-RIBBON-UX-AND-V1-WIRE`)

- **Date:** `2026-11-28`
- **Branch:** `feat/wave-9-track-c` (off post-Phase-9A `main` `6db8cc2`)
- **Code Commit:** `6cdd0d3` (`feat(wave-9-track-c): promote 9-tab ribbon workbench, wire calibration/unit-sync/FSA, and add script 13`)
- **Atomic Golden Commit:** `c5e09ee` (`golden(wave-9): re-baseline 01-12 for 9-tab ribbon and approve 13-w9-daily-shop-ux`)
- **Environment:** Desktop Linux headed Chromium (`1280×720`, `slowMo=250 ms`, WebGL2 hardware-accelerated)
- **Static Zero-Hook Guard:** `PASS` (`13` script files audited, `0` `window.__*` hooks)
- **Overall Verdict:** **`PASS` (`61/61` PASS across `01`–`13`, `0` console/page/WebGL errors, `3/3 PROVED_FAIL` on Script `13`)**

## 1. Visual Inspection Summary (`read_file` Full-Size PNG Audit)

Representative screenshots across `01`–`12` (`01-01`, `01-06`, `06-01`, `07-01`, `08-02`, `09-01`, `10-03`, `11-01`, `12-01`) and **all 3 frames** of new Script `13` (`13-01`, `13-02`, `13-03`) were inspected full-size via `read_file` prior to atomic golden commit `c5e09ee`:

| Frame | Inspected Visual Checks | Result |
| :--- | :--- | :---: |
| `01-01` | All 9 tabs (`SOLID \| SKETCH \| LEATHER \| ASSEMBLY \| MACHINERY \| HOROLOGY \| CAM \| INSPECT \| EXPORT`) unclipped at `1280×720`; `SOLID` active; Box 1 shaded + edges; `WebGL OK (0)` | `PASS` |
| `01-06` | `EXPORT` tab active showing `EXACT B-REP INTERCHANGE (ISO-10303-21)` (`ISO-10303-21 valid (22748 bytes)`) alongside `PRODUCTION 2D / 3D INTERCHANGE` (`Tier-1 Export`, `Shop Folder`); `WebGL OK (0)` | `PASS` |
| `06-01` | `SKETCH` tab active with inline `SPLINE & G2` (`CV Spline`, `Fit Spline`, `G2`) and zero off-screen overflow; `ADVANCED SKETCH TOOLS` popover scrubbed of `(M3.4a)`; `WebGL OK (0)` | `PASS` |
| `07-01` | `INSPECT` tab active with `PARAMETERS & CALIBRATION` (`Params (fx)`, `Surface QA`, `Shop Calibration`) + Mass & B-Rep readouts; `SJ CAD STUDIO` scrubbed of `(M4)`/`(M3.4b)`; `WebGL OK (0)` | `PASS` |
| `08-02` | `INSPECT` -> `Surface QA` drawer scrubbed of `(M4.1 / M5.1)`; 3-zone OR-03 Draft-Angle Map + undercut markers rendered cleanly; `WebGL OK (0)` | `PASS` |
| `09-01` | 1-click `ASSEMBLY` tab active; `ASSEMBLY WORKBENCH` scrubbed of `(M5.1)`; Voron 3-level subassembly + amber highlight + BOM + AP242 PASS; `WebGL OK (0)` | `PASS` |
| `10-03` | 1-click `MACHINERY` tab active; `MACHINERY WORKBENCH` Sheet Metal tab showing `MG-1 4-Wall Hopper`, `K-Factor Override` field, amber Test 5 badge, 3D bent hopper & 1:1 flat SVG; `WebGL OK (0)` | `PASS` |
| `11-01` | 1-click `HOROLOGY` tab active; `HOROLOGY WORKBENCH` scrubbed of `M6.*`; 5-spoke brass `60T` watch wheel (`m=0.05 mm`) + H-06 VDA 4955 readout; `WebGL OK (0)` | `PASS` |
| `12-01` | 1-click `CAM` tab active; `CAM WORKBENCH` scrubbed of `M7.*`; cyan 2D Contour arcs around Box 1; `WebGL OK (0)` | `PASS` |
| `13-01` | All 9 tabs visible unclipped; 1-click `LEATHER` tab auto-opens `SJ CAD STUDIO` Leather pane with multi-panel Wallet pattern SVG; `WebGL OK (0)` | `PASS` |
| `13-02` | 1-click `CAM` tab with `T6: 6mm 3F Ball`, `3D Parallel (C-02)` verbatim `0.50 mm` stepover on active Box 1 B-Rep (`131 moves`, `cut 1254.0 mm`), zero demo-fallback badge; `WebGL OK (0)` | `PASS` |
| `13-03` | `INSPECT` -> `Shop Calibration` drawer (`MEASUREMENT-KIT` Tests 1–6) showing green `Test 5 Sheet Metal: owner-calibrated` (`0.36`) with `Test 6 CNC` and `Horology` remaining honestly `reference-default`; `WebGL OK (0)` | `PASS` |

## 2. Post-Re-Baseline Verification Results (`c5e09ee`)

- **`npm run test:handson` (`01`–`13`):** `total=61 | PASS=61 | PROVED_FAIL=0 | NEW=0 | FAIL=0`
  - `01-workbench-m1` (`01-01..01-06`): `6/6 PASS` (`0.0000%` diff)
  - `02-sketcher-m2` (`02-01..02-06`): `6/6 PASS` (`0.0000%` diff)
  - `03-dressing-m3-1c1` (`03-01..03-04`): `4/4 PASS` (max diff `0.0408%`)
  - `04-persistence-timeline` (`04-01..04-05`): `5/5 PASS` (`0.0000%` diff)
  - `05-construct-patterns-loft-sweep-m3-1c2` (`05-01..05-06`): `6/6 PASS` (max diff `0.0384%`)
  - `06-sketcher-m3-4a` (`06-01..06-05`): `5/5 PASS` (`<= 0.05%` diff)
  - `07-m4-studio-params-export` (`07-01..07-05`): `5/5 PASS` (`0.0000%` diff)
  - `08-m34c-surface-hpgl-instanced` (`08-01..08-05`): `5/5 PASS` (`0.0000%` diff)
  - `09-w5-assembly-spline-extents` (`09-01..09-04`): `4/4 PASS` (`0.0000%` diff)
  - `10-w6-mates-sheet-metal-hlr` (`10-01..10-04`): `4/4 PASS` (`0.0000%` diff)
  - `11-w7-horology-workbench` (`11-01..11-04`): `4/4 PASS` (`0.0000%` diff)
  - `12-w8-cam-workbench` (`12-01..12-04`): `4/4 PASS` (`0.0000%` diff)
  - `13-w9-daily-shop-ux` (`13-01..13-03`): `3/3 PASS` (`0.0000%` diff)
- **`npm run test:handson:prove-failure -- --script=13`:** `total=3 | PASS=0 | PROVED_FAIL=3 | NEW=0 | FAIL=0`
  - `13-01`: `PROVED_FAIL | diff=6.1321% (56513 px) | webgl=OK (0)`
  - `13-02`: `PROVED_FAIL | diff=4.8125% (44352 px) | webgl=OK (0)`
  - `13-03`: `PROVED_FAIL | diff=5.0868% (46880 px) | webgl=OK (0)`
