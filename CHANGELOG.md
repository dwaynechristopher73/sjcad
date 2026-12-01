# Changelog

All notable changes to **SJ Cad** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.1.0] - 2026-12-01

Minor feature and shop-realism release (`ADR 022`) delivering mandatory Stage 0 `P-18` bundle reclamation + offline `/knowledge/*.json` static catalog precaching, sculpted 3D Product Realism (`R14b`), the embedded 14-volume + 19-DFM-rule Leathercraft & Stitch/Lace Knowledge Engine (`OR-17`) with multi-machine CAM & Tajima `.DST` export, the Platform & Science Manual (`ADR 024` / `OR-18`), Madison Execution Monitor (`ADR 023`), `16`-shard StrykerJS `Q-01` expansion (`68,620` mutants, `0` runtime errors), and zero-WASM-churn `F-02`/`X-05` external corpus remediation — all inside **`P-18 = 494,768 B <= 495,000 B`** (`5,232 B` reserve below immutable `500,000 B`, `+0 B` WASM rebuild) with **`106 / 112`** Scorecard coverage (**`25 / 25` Lead Score `100%`**, **`25 / 25` desktop regression PASS vs `v1.0.0`**).

### Added
- **Offline `/knowledge/*.json` Static Reference Data Architecture (Stage 0 `W12-R5a/b`, `PR #111`/`#116`):**
  - Build-time `knowledge-pack-vite-plugin.ts` externalizing declarative tool, kerf, shrink, glyph, hide, and `OR-17` leathercraft catalogs into Service Worker precached `/knowledge/{shop-catalogs,leather-knowledge}-v1.json` (`+0 B` runtime JS, verified 100% offline under `COOP`/`COEP` headers in `E-01` & `w12-leather-knowledge.spec.ts`), reclaiming `-26,675 B` Brotli `q=11` in Stage 0 (`491,492 -> 464,817 B`) before Wave 12 features.
- **Sculpted 3D Product Realism (`R14b`, `PR #112`/`#116`):**
  - `17` tannery-authentic leather PBR swatches (foreign-keyed via `physicsProfileId` to `LEATHER_PHYSICS_CATALOG`) and `6` metallic hardware finishes (`hide-library.ts`).
  - Sculpted 3D B-Rep cast buckles (`buckle-3d-builder.ts`: `heel-bar`, `center-bar`, `roller`, `watch-tang`) with pre-cut `>= 2.0°` casting draft, exact roller window/sleeve fit, and `X-10` watertight `STL`/`3MF` export; dual-mode coiled `buckled-loop` + 1:1 `flat-pattern` 3D belt assemblies (`belt-3d-builder.ts`) with zero-copy `Transferable` worker payloads (`P-13 = 0`).
  - Sculpted `Ø40 mm` horology watch case (`watch-case-builder.ts`, `0.025 mm` radial clearance to `HG-3` `Ø36.60 mm` mainplate, `K-08` `STEP AP242` `<= 1e-6` rel vol) and curved-bridge `HG-3` 17-jewel movement showcase (`hg3-movement.ts`).
- **Leathercraft, Multi-Layer Physics & Stitch/Lace Knowledge Engine (`OR-17`, `PR #113`/`#116`):**
  - `17`-file modular knowledge base (`docs/knowledge/{leather,stitching-and-lacing}/`) and `8` pure-TS `@sjcad/leather` engines covering global `D1`–`D4` belt sizing, 2-/3-layer neutral-axis & *bombé* physics, `12`-rule Leather DFM (`DFM-L01..L12`), `7`-unit thread & lace catalog (incl. `316L` stainless wire/cable), exact integer mating-seam parity (`N_A === N_B`), Turk's Head `gcd(L, B) = 1`, 3D Darboux stitch/lace sweeping (`InstancedMesh` + merged `BufferGeometry`), and `7`-rule Stitch/Lace DFM (`DFM-ST-01..07`).
  - Zero-circular-dependency `@sjcad/interchange` 8-layer multi-ply leather CAM (`leather-cam-layers.ts`) with hard **`DFM-L04` zero-byte CO₂ laser toxic-fume interlock** across all `11` banned plies (PVC, Kydex, FKM, ePTFE, Neoprene, G10/FR4, Poron XRD, spring steel) and mandatory chrome-tan HEPA/activated-carbon fume advisory; exact clicker tonnage unit bridge (`shearFactorLbfPerMm = (tonsPerInch * 2000) / 25.4`, `<= 1e-9 tons` parity); and binary **Tajima `.DST` exporter + round-trip parser** (`tajima-dst-exporter.ts`, `512`-byte header, `0.1 mm` balanced-ternary encoding, `<= 0.10 mm` cumulative error diffusion, multi-jump splitting, `2,000`-step full-belt support).
  - Lean `StudioDrawer` Leather DFM & Multi-Machine CAM UI (`leather-dfm-panel.ts`, exact `mm`/`µm`/`in` conversion with `0.000 µm` unit-switch drift, distinct `DFM-L01` `>= 2.0 mm` vs `DFM-ST-04` `>= 3.0 mm` labels, deterministic `DocumentSession` undo/redo), Playwright E2E (`32/32` PASS), and Layer 2 visual script `15-w12-realism-and-leather-knowledge` (`69/69` Layer 2 PASS, `5/5 PROVED_FAIL`, `0` hooks).
- **Platform & Science Manual (`ADR 024` / `OR-18`, `PR #110`), `OR-14`..`OR-16` Specs (`PR #108`), and Madison Execution Monitor (`ADR 023`, `PR #109`):**
  - Offline `/manual.html` Platform & Science Manual with executable CI calculation audit (`npm run manual:audit`) and `ADR 023` watchdog tooling.
- **Post-`v1.0.0` External Corpus Remediation & `16`-Shard `Q-01` Expansion (`PR #113`/`#114` + Stage Close):**
  - Exact native OCCT `makeEllipseArc` (quarter-arc + axis-swap) & `makeBSplineEdge`, `extrude_bodies` UUID scoping, signed `TwoSides` interval extrusion, staged opt-in `healImportedShape()`, and scale-aware `tessellateRelative` guard (`+0 B` WASM rebuild), lifting **`F-02`** from `91.42% -> 93.33%` (`1,610/1,725`, `+33` designs, `0` crashes) and **`X-05`** from `96.6% -> 97.1%` (`971/1,000`, `+5` models, `6` crashes, `0` leaks).
  - Expanded `Q-01` StrykerJS matrix from `13 -> 16` shards (`71` pure modules, `68,620` mutants, `0` runtime errors), lifting `@sjcad/kernel` to `62.05%`, `@sjcad/interchange` to `39.36%`, and `@sjcad/leather` from `36.56% -> 41.17%` (all `8/8` new `OR-17` files `50.45%–75.00%`).

### Fixed
- Restored `WebGLInfo.update()` triangle/line/point accounting behind an opt-in `{ trackRenderInfo: true }` option in `packages/app/three-browser-vite-plugin.ts` used exclusively by `packages/app/vite.perf.config.ts` (`+0 B` in production `packages/app/dist/`), fixing `P-09`/`P-10` GPU triangle verification after Stage 0 `W12-R1`.

### Known Limitations & Declared Gaps (`7`)
- **Verified Scorecard (`v1.1.0`, `179e171`):** **`106 / 112`** measured (**`105 / 105` non-gap measured**: `78/80` Parity PASS + `25/25` Lead Score `100%` + `1` report-only `A-04`; improved `F-02 = 93.33%` [`1,610/1,725`, `0` crashes] and `X-05 = 97.1%` [`971/1,000`, `6` crashes, `0` leaks] honestly reported under Owner-Approved `ADR 021` §7 / `ADR 022` §4 disposition with zero tolerance weakening; **`25/25` desktop regression PASS vs `v1.0.0`**), leaving strictly `6` unmeasured `DECLARED-GAP` rows.
- **Declared Gaps (`7`):** `A-04`, `A-09`, `H-07`, `X-04`, `X-12`, `C-11`, and `D-02` (unchanged from `v1.0.0`).
- **License:** No public open-source license is declared yet (all rights reserved to the repository owner; upstream runtime dependencies retain `LGPL-2.1-only` w/ OCCT exception, `MIT`, and `BSL-1.0`).

---

## [1.0.0] - 2026-11-30

General Availability release completing parametric Configurations & Design Tables (`OR-05`), all `13` owner Golden Projects (`LG-1..5`, `MG-1..5`, `HG-1..3`), `S-06` 1,000-variable sketch closure (`80/25/7`), zero-baseline ESLint (`Q-04`), enforced V8 coverage floors (`Q-02`), 13-shard Phase 1 + 2A StrykerJS mutation testing (`Q-01`), structured Layer 2 visual verification (`Q-05`), 3-OS cross-platform determinism (`E-02`, **`25/25` Lead Score**), and real out-of-git external corpora replay (`X-03`, `X-05`, `F-02`) achieving **`106 / 112` (`100%` non-gap measured)** Scorecard closure (`78/80` Parity PASS + `25/25` Lead PASS + `A-04` report-only + `2` Owner-Dispositioned `ADR 021` §7 external-corpus rows `F-02`/`X-05`).

### Added
- **Parametric Configurations, Design Tables & Batch Export (`@sjcad/kernel`, `@sjcad/interchange`, `@sjcad/app` — `OR-05`):**
  - Additive `v1` `DocumentConfigurationTable` with deterministic undo/redo commands, `E-04` persistence, RFC 4180 LF-only CSV import/export (`K-08`), and a 31-size belt family generator (US `26–60` + EU `70–130`).
  - Zero-dependency callback-based configuration batch exporter (`configuration-batch-export.ts`, `<= 256 MiB` deterministic `.zip` or sequential Shop Output Folder FSA write, strict per-row `checkpoint()`/`releaseSince()` `P-13 = 0`, zero main-thread long tasks `P-17 = 0`).
  - Integrated `StudioDrawer` Configurations & Batch Export UI with full Playwright E2E and Layer 2 hands-on visual verification (`14-w10-configurations-golden`, `64/64 PASS`).
- **1,000-Variable Sketch Promotion (`S-06` — `80/25/7` Registry Promotion):**
  - Sparse `O(nnz)` Phase 3 fallback (`DENSE_DIAGNOSTIC_MAX_VARS = 256`) and MINPACK `ftol` stationary-point exit reducing large-sketch solve cost to `< 10 ms` p95 (`<= 50 ms` target, `<= 1e-6 mm` residual, `0` branch flips), promoting `S-06` from `DECLARED_GAP` to `MUST_MATCH`.
- **Full 13-Project Golden Manufacturing Acceptance (`LG-1..5`, `MG-1..5`, `HG-1..3`):**
  - Headless verification covering cast belt buckle (`MG-4`, `U-02` draft/undercut + `OR-03` alloy shrink `<= 1e-5 mm`), horology 3-part watch case (`HG-1`, `±1e-4 mm` lugs) & `LG-5` strap `[0.20, 0.40] mm` lug clearance (`0` B-Rep interference), `LG-1` 31-size tiled/die/nested belt batch export, `MG-1..3` sheet metal & Bridgeport DRO, `HG-2..3` perpetual movement kinematics, and out-of-git `GPL-3.0-only` Voron 2.4r2 (`MG-5`) harness.
- **Wave 11 Scorecard Closure & Quality Hardening (`Q-01`, `Q-02`, `Q-04`, `Q-05`, `E-02`, `X-03`, `X-05`, `F-02`):**
  - **Zero-Baseline ESLint (`Q-04`):** Deleted `eslint.baseline.mjs`, resolved all remaining lint findings without `eslint-disable` bypasses, and added parallel 3-group workspace linting (`scripts/run-lint.mjs`).
  - **Enforced V8 Coverage Floors (`Q-02`):** Locked upward-only post-Wave-10 headless and `@sjcad/app` Tier-A coverage floors with `0/0` empty-module illusion guards inside `scripts/run-coverage.mjs`.
  - **13-Shard Phase 1 + Phase 2A StrykerJS Matrix (`Q-01`):** Expanded pure-TS mutation configs across all 6 headless packages (`@sjcad/{kernel,interchange,leather,horology,assembly,cam}`, `62,281` total mutants, `0` runtime errors, `@sjcad/kernel 59.09% >= 58%`, all 6 floors locked & passing) with `scripts/run-mutation-summary.mjs`, `3.8×` faster `milling-25d.ts` adaptive clearing hot loops, and sharded CI workflow.
  - **Structured Layer 2 Visual Verification (`Q-05`):** Added `HandsOnSummaryV1` JSON emission and `PROVED_FAIL` proof tracking in `packages/app/handson/harness.ts` while preserving immutable `PIXEL_THRESHOLD = 0.15` and `MAX_DIFF_PIXEL_RATIO = 0.005`.
  - **3-OS Cross-Platform Determinism (`E-02`):** Extended schema `1.1.0` (`STEP AP214/AP242` + `SVG` + `DXF` SHA-256 & byte lengths), strict same-commit & distinct OS-kernel parity, standalone `emit-e02-determinism.ts`, `verify-e02-summary.mjs`, and isolated 3-OS GitHub Actions workflow (`ubuntu-latest`, `macos-latest`, `windows-latest`).
  - **Real Out-of-Git Corpora Replay (`X-03`, `X-05`, `F-02`):** Added pure-TS `fusion-gallery-translator.ts` (permanently removing the `F-02` self-comparison fallback), `COMPLEX_ENTITY` CAx-IF GVP parsing for `X-03`, streaming `> 2 GiB` ZIP + selective 1,000-model `.7z` extraction, and `50`-model subprocess chunk isolation (`replay-corpora-worker.mjs`, `30 s` parent `SIGKILL`, `1.5/2.5 GB` RSS guards, `P-13 = 0`, `0` external CAD assets in Git, `0` PR CI network calls).
  - **Anti-Gaming Benchmark Wiring (`run-benchmarks.mjs`) & Release Docs:** Wired Pillar 2B commit-fresh, zero-fabrication ingestion for all 8 remaining non-gap metrics, ratcheted `Q-01` (`>= 58%`) and `Q-02` (`>= 87%`), and authored `docs/RELEASE-CHECKLIST.md`.

### Known Limitations & Declared Gaps (`7`)
- **Verified Scorecard (`v1.0.0` GA, `552efaf`):** **`106 / 112`** measured (**`105 / 105` non-gap measured**: `78/80` Parity PASS + `25/25` Lead PASS + `1` report-only `A-04`; `F-02 = 91.42%` [`1,577/1,725`, `0` crashes] and `X-05 = 96.6%` [`966/1,000`, `8` upstream OCCT WASM crashes/timeouts] honestly reported under Owner-Approved `ADR 021` §7 disposition with zero tolerance weakening), leaving strictly `6` unmeasured `DECLARED-GAP` rows.
- **Declared Gaps (`7`):** 2,000–10,000 part browser assemblies (`A-04`), rigid-body physics dynamics (`A-09`), native turning/Swiss-type CAM (`H-07`), embedded STEP PMI/GD&T (`X-04`), proprietary formats (`X-12`), physical shop cut accuracy (`C-11`), and full dimensioned 2D drawings (`D-02`).
- **License:** No public open-source license is declared yet (all rights reserved to the repository owner; upstream runtime dependencies retain `LGPL-2.1-only` w/ OCCT exception, `MIT`, and `BSL-1.0`).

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
