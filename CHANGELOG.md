# Changelog

All notable changes to **SJ Cad** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0-rc.1] - 2026-11-28

First release candidate completing all core CAD, leathercraft, industrial machinery, horology, and multi-axis CAM milestones along with daily-shop UX, calibration, offline PWA packaging, and bundle headroom hardening.

### Added
- **Parametric Solid Modeling & 2D Sketching (`@sjcad/kernel`, `@sjcad/app`):**
  - Open CASCADE Technology (`occt-wasm`) headless B-Rep kernel running off-thread in a Web Worker with zero-copy `Transferable` meshes, persistent topological naming, deterministic undo/redo, crash-safe autosave (`localStorage` + IndexedDB), feature suppression, and timeline rollback.
  - Domain precision profiles (`horology`, `machining`, `leather`) with canonical IEEE-754 `mm` storage and `mm` / `µm` / `in` UI switching.
  - 2D constraint sketcher with 21 constraint types (including symmetric, collinear, and G2 continuity), splines, offset/trim/extend/fillet/mirror/pattern/project/text tools, DCEL profile detection, and sparse `LDL^T` Dogleg solver (`S-05` <= 4 ms at 150 vars, <= 16 ms at 400 vars).
  - Parametric primitives, extrude, revolve, cut, fillet, chamfer, shell, booleans, datum planes & axes, linear/circular patterns, mirror, loft, sweep with guide curves, user parameters & equations, and surface quality inspection (zebra, curvature, comb, draft, deviation).
- **Leathercraft & Surfacing (`@sjcad/leather`, `@sjcad/interchange`):**
  - Developable `UnrollSrf` and double-curved `Squish` flattening with anisotropic material presets, strain heatmaps, and `SquishBack` curve round-trip.
  - Parametric belts, wallets, watch straps, gussets, stitch-line generation, seam-allowance offsetting, hide library with defect-zone avoidance, and 2D irregular nesting.
  - Tier-1 2D/3D production exports: 1:1 true-scale LightBurn SVG, DXF (`R12`/`R2000`) & clicker-die blade rules, kerf compensation with collapse checks, HPGL/PLT (`40 plu/mm`) drag-knife output, STEP (`AP203`/`AP214`/`AP242`) with CAx-IF validation properties & setup sheets, and watertight STL/3MF with casting shrink scaling.
- **Industrial Machinery & Assemblies (`@sjcad/assembly`, `@sjcad/kernel`):**
  - Hierarchical multi-body assembly DAG, BOM & parallel-axis mass/CoM/inertia rollup, XCAF STEP AP242 hierarchy round-trip, and 500-part instanced rendering.
  - 19 `SE(3)` 3D mate/joint types, exact B-Rep interference checking, sheet-metal bend/flat-pattern modeling (`U-07 <= 1e-6 mm`), exact orthographic HLR DXF/SVG projection (`D-01`), and Bridgeport DRO coordinate setup sheets.
- **Mechanical Horology (`@sjcad/horology`):**
  - Micron-precision true involute (`<= 1e-5 mm` flank error) and NIHS-20-02 epicycloidal watch gear/pinion generators (`m = 0.05–10 mm`), VDA 4955 `< 0.020 mm` sub-threshold export warnings, ISO 286 limits/fits, jewel bearing press-fit seats, worst-case/RSS/`Cp`/`Cpk` tolerance stack-up, gear-train kinematic sweeps, and `H-07` turning/Swiss-type STEP AP242 handoff bundles.
- **Native Multi-Axis CAM & Post-Processors (`@sjcad/cam`):**
  - 2.5D pocket/contour/drilling/thread-milling/drag-knife, 3-axis parallel/adaptive/rest/pencil, `3+2` indexed, and 5-axis simultaneous swarf & surfacing toolpaths, wired directly to active document B-Rep solids with explicit demo-fallback badges when no eligible solid/face is present.
  - Volumetric Tri-Dexel stock & gouge verification, 5-axis holder & fixture collision checking with tilt-away resolution, and 8-dialect CNC post-processors (Haas NGC, LinuxCNC/PathPilot, GRBL, Mach3/4, Fanuc, Siemens Sinumerik, Heidenhain TNC, HPGL/PLT) with independent forward-kinematic back-plot verification (`C-07`).
- **Daily-Shop UX, Shop Calibration & Local-First Distribution:**
  - First-class 9-tab Ribbon Workbench (`SOLID`, `SKETCH`, `LEATHER`, `ASSEMBLY`, `MACHINERY`, `HOROLOGY`, `CAM`, `INSPECT`, `EXPORT`).
  - Locally persisted `ShopCalibrationProfile` (`schemaVersion: '1.0.0'`) with JSON import/export and physical shop protocols (`docs/architecture/MEASUREMENT-KIT.md`, Tests 1–6: Laser Kerf, Casting Scale Factor, Leather Working-Load Stretch, Wet-Molding Limit, Sheet-Metal K-Factor, and CNC Air-Cut & Al 6061-T6 Verification Coupon).
  - Progressive File System Access API (`packages/app/src/persistence/file-io.ts`) with in-place `Ctrl+S` save, Shop Output Folder exports, viewport `.sjcad.json` drag-and-drop, PWA `launchQueue` handling, and automatic Blob download fallback.
  - Hardened offline PWA packaging (`192×192` & `512×512` `any maskable` PNG icons, `manifest.json` `file_handlers`, Service Worker PNG precaching `< 5 KB`).
  - Zero-dependency local production server (`scripts/serve-dist.mjs`) serving `packages/app/dist/` on `127.0.0.1:4173` with mandatory `COOP`/`COEP`/`CORP`/`nosniff` headers, `application/wasm` MIME, and strict path-traversal protection.
  - User documentation (`README.md`, `CHANGELOG.md`, `docs/USER-GUIDE.md`).

### Changed & Fixed
- Reclaimed `> 20 KB` of Brotli `q=11` JavaScript bundle headroom inside the immutable `500,000 B` `P-18` ceiling (strictly `3` `.js` assets, `0` WASM rebuilds).
- Removed silent `1.5 mm` clamping on `3d-parallel` CAM stepover; user stepover is honored verbatim up to the interactive pass-count cap with explicit warning reporting when capped.
- Aligned `T6` 6 mm ball endmill label (`3F Ball`) with the 3-flute tool library definition.
- Added optional sheet-metal `kFactorOverride` input and Test 5 calibration status handling.
- Synchronized global `mm` / `µm` / `in` display units across Machinery, Horology, and CAM toolpath/simulation panels while keeping canonical `mm` kernel payloads and explicit `G21`/`G20` post-processor unit selection.

### Known Limitations & Declared Gaps
- **Scorecard Baseline:** `97 / 112` metrics measured (`97/97 PASS`, `72/79` parity, `24/25` lead, `0` failures).
- **Declared Gaps (`8`):** 1,000-variable sketch (`S-06`), 2,000–10,000 part browser assemblies (`A-04`), rigid-body physics dynamics (`A-09`), native turning/Swiss-type CAM (`H-07`), embedded STEP PMI/GD&T (`X-04`), proprietary formats (`X-12`), physical shop cut accuracy (`C-11`), and full dimensioned 2D drawings (`D-02`).
- **Shop Calibration Defaults:** Default laser kerf, casting shrinkage, leather stretch, sheet-metal K-factors, and CNC machine envelopes are `reference-default` estimates until calibrated on physical shop equipment using `docs/architecture/MEASUREMENT-KIT.md` Tests 1–6.
- **License:** No public open-source license is declared yet (all rights reserved to the repository owner; upstream runtime dependencies retain `LGPL-2.1-only` w/ OCCT exception, `MIT`, and `BSL-1.0`).
