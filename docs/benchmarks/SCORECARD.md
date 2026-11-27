# SJ Cad Scorecard — e3f1e0b — desktop — 2026-11-27

> **Auto-generated** from recorded benchmark report (`schemaVersion: 1.0.0`). Zero hand-written numbers; every unmeasured metric is explicitly listed as `not yet measured`.

## Headline Scores

| Score | Passed | Failed | Unmeasured | Total |
| :--- | :---: | :---: | :---: | :---: |
| **Parity Score (`MUST-MATCH`)** | **62** | 0 | 17 | **79** |
| **Lead Score (`BEAT`)** | **24** | 0 | 1 | **25** |
| **Declared Gaps (`DECLARED-GAP`)** | — | — | 8 | **8** |

- **Measured Coverage:** 87 / 112 metrics measured (25 `not yet measured`).

## Host Fingerprint

| Field | Value |
| :--- | :--- |
| Host Class | `desktop` |
| OS | Linux 7.0.0-44-generic (linux x64) |
| CPU | AMD Ryzen 9 3950X 16-Core Processor |
| Logical Cores | 32 |
| Memory (GB) | 31.25 |
| GPU Renderer | ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0) |
| Browser | Chromium 159.0.0.0 |
| Node Version | `v26.13.1` |
| Commit | `e3f1e0b` |
| Generated At (UTC) | `2026-11-27T21:02:35.296Z` |

## Measured Metrics (87)

| ID | Metric | Tier | Gate | Target | Measured | Status | Milestone |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| `K-01` | Smallest feature surviving extrude -> cut -> fillet -> STEP round trip | `MUST-MATCH` | `verify` | Step 1e-3 / 1e-2 / 5e-2 mm survives; dim error <= 1e-5 / 1e-4 / 1e-3 mm (Q1) | 646.555 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-02` | Volume, area, centroid of box, cylinder, cone, sphere, torus at 0.05 / 50 / 5,000 mm vs closed form | `MUST-MATCH` | `verify` | Ratcheted: <= 1e-10 planar / <= 1e-9 curved (>= 50 mm elementary); <= 1e-8 / 1e-7 full sweep | 18.948 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-03` | 20-op known-answer part (extrudes, cuts, patterns, fillets) vs closed-form volume & dims | `MUST-MATCH` | `verify` | Vol rel <= 1e-7; dims <= 1e-5 / 1e-4 / 1e-3 mm (Q1) | 2082.23 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-04` | Tolerance growth: max vertex/edge/face tolerance (toBREP() parser) after 50 chained booleans | `MUST-MATCH` | `verify` | <= 1e-5 / 1e-4 / 1e-3 mm (Q1) | 770.796 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-05` | Angular closure of 360-instance circular pattern; datum axis direction error | `MUST-MATCH` | `verify` | <= 1e-11 rad | 381.167 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-06` | Modeling envelope: repeat K-03 translated 0, 1 m, 10 m from origin (>10 m declared gap) | `MUST-MATCH` | `verify` | Same pass limits as K-03 out to 10 m | 3027.1 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-07` | Mixed scale: m = 0.05 mm watch gear & 2,000 mm panel in one doc, both valid, exact interference | `MUST-MATCH` | `verify` | Both valid; K-01 limits hold | 1e-9 mm (1/1 tests) | **PASS** | M6.1 |
| `K-08` | Export determinism: canonical STEP (IB1a) & SVG/DXF (M3.2) bytes identical across 3 runs & hosts | `BEAT` | `verify` | 100% byte-identical | 77.193 ms (3/3 tests) | **PASS** | INFRA-BENCH-1a (STEP) / M3.2 (SVG/DXF) |
| `K-09` | Tessellation chordal deviation on sphere, torus, B-spline loft face | `MUST-MATCH` | `verify` | Measured max chord error <= profile linearDeflectionMm (5e-4 / 1e-2 / 5e-2 mm) | 5615.38 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-10` | Mass properties: center of mass & inertia tensor vs closed form | `MUST-MATCH` | `verify` | Rel error <= 1e-6 (ratchet toward 1e-8) | 4.061 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-11` | Solid validity: every feature output across all solid FeatureKinds passes isValidShape | `MUST-MATCH` | `verify` | 100% valid | 255.646 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `S-01` | Solver residual on fully constrained sketches across all 3 profiles | `MUST-MATCH` | `verify` | Ratcheted: <= 1e-6 / 1e-6 / 1e-4 mm | 18.463 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `S-02` | Constraint types supported vs R6 §2.2 | `MUST-MATCH` | `verify` | Existing 18 + symmetric, collinear (M3.4a), G2 (M4.1) | 21 count (9/9 tests) | **PASS** | M3.4a / M4.1 |
| `S-03` | Sketch entity & modify tool coverage vs R6 §2.2 | `MUST-MATCH` | `verify` | Ellipse, slot, polygon, offset, trim, extend, mirror, pattern, fillet, project, text (M3.4a); splines (M4.1) | 100 pct (18/18 tests) | **PASS** | M3.4a / M4.1 |
| `S-04` | Diagnostics: exact redundant & minimal conflicting constraint IDs on 30 seeded faults | `BEAT` | `verify` | 100% exact IDs | 19.674 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `S-05` | Drag-solve latency (p95) on 150 and 400 coupled variables | `MUST-MATCH` | `bench` | <= 4 ms at 150; <= 16 ms at 400 | 3.683 ms (median of 5; stat=p95; 150-var p95=3.567ms med=2.689ms (<=4ms); 400-var p95=3.683ms med=2.687ms (<=16ms)) | **PASS** | INFRA-BENCH-1b |
| `S-07` | Convergence from perturbed starts on 200-sketch corpus (incl. Gallery) & 0 drag branch flips | `MUST-MATCH` | `verify` | >= 99.5% converge; 0 branch flips | 103.411 ms (1/1 tests) | **PASS** | INFRA-BENCH-2 |
| `S-08` | DCEL profile detection on 100 nested/intersecting sketches vs Green's theorem area | `MUST-MATCH` | `verify` | 100% regions; area error <= 1e-9 mm^2 | 43.273 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `F-01` | Feature coverage: all MUST-MATCH rows of R6 §2.2 Solid & Param (incl. G-12 timeline controls) | `MUST-MATCH` | `report_only` | 100% of MUST-MATCH rows | 100 pct (1/1 tests) | **PASS** | M3.4c |
| `F-03` | Fillet/chamfer 40-case torture corpus (blend overflow/setback sub-facet declared gap) | `MUST-MATCH` | `verify` | >= 90% succeed; 100% failures return FAULTY_EDGES, 0 crashes/invalid solids | 1099.93 ms (1/1 tests) | **PASS** | INFRA-BENCH-2 |
| `F-04` | Boolean robustness on 500 coplanar/tangent/near-coincident/sliver pairs | `MUST-MATCH` | `verify` | >= 99% valid; 0 silent invalid solids | 3453.92 ms (1/1 tests) | **PASS** | INFRA-BENCH-2 |
| `F-05` | Shell/offset 30-case corpus approaching minimum concave radius | `MUST-MATCH` | `verify` | >= 95% succeed; structured error otherwise | 677.107 ms (1/1 tests) | **PASS** | INFRA-BENCH-2 |
| `F-06` | Persistent naming stability across 100 scripted upstream edits under downstream fillet | `BEAT` | `verify` | 0 silent wrong-face rebinds; rebind or MISSING_TOPOLOGY_REF | 3038.2 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `F-07` | Undo/redo determinism: 1,000 random command sequences, state hash after undo-all + redo-all | `BEAT` | `verify` | 100% equal state hashes | 31490.3 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `F-08` | Rebuild equivalence: fresh rebuild from scratch equals cached incremental state hash | `MUST-MATCH` | `verify` | 100% equal state hashes | 427.471 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `F-09` | User parameters & equations drive features; cyclic reference detected structurally | `MUST-MATCH` | `verify` | Implemented; structured cycle error | 100 pct (3/3 tests) | **PASS** | M3.4b |
| `F-10` | Loft/sweep validity on 20 cases incl. guide curves (SweepMode.Auxiliary) & twist | `MUST-MATCH` | `verify` | >= 95% valid; closed-form vol rel <= 1e-6 | 273.392 ms (2/2 tests) | **PASS** | M3.4c |
| `U-01` | Patch continuity at joins (G3/Class-A sub-facet declared gap) | `MUST-MATCH` | `verify` | G0 <= brep tol; G1 <= 0.05 deg; G2 <= 1% | 0.05 pct (2/2 tests) | **PASS** | M4.1 |
| `U-02` | Surface analysis tools present: zebra, curvature map, comb, draft, deviation | `MUST-MATCH` | `report_only` | All 5 tools shipped | 5 count (1/1 tests) | **PASS** | M4.1 |
| `U-03` | Developable unroll (UnrollSrf class) of cylinder, cone, ruled strip vs closed form | `BEAT` | `verify` | Area rel <= 1e-6; edge error <= 5e-3 / 2e-2 / 5e-2 mm; per-edge report | 4.91 ms (5/5 tests) | **PASS** | M4.2 |
| `U-04` | Double-curved flatten (Squish class): spherical cap & symmetric saddle | `MUST-MATCH` | `verify` | 0 inverted tris; symmetry <= 1e-6; per-tri strain map | 31.661 ms (2/2 tests) | **PASS** | M4.2 |
| `U-05` | Material stretch/compress bias controls | `MUST-MATCH` | `verify` | 5 presets (ADR 006) | 119.198 ms (1/1 tests) | **PASS** | M4.2 |
| `U-06` | Flat-to-3D curve round trip (SquishBack class) | `MUST-MATCH` | `verify` | Position error <= 0.05 mm | 35.921 ms (3/3 tests) | **PASS** | M4.2 |
| `U-07` | Sheet-metal flat length vs bend-allowance closed form (K-factor/BA/BD) | `MUST-MATCH` | `verify` | <= 1e-6 mm | 1e-12 mm (1/1 tests) | **PASS** | M5.3 |
| `L-01` | Stitch spacing along arc length, exact hole count & corner anchoring | `BEAT` | `verify` | Spacing error <= 0.01 mm; exact count | 9.619 ms (3/3 tests) | **PASS** | M4.3 |
| `L-02` | Seam-allowance offset accuracy & zero self-intersections on 50 cases | `BEAT` | `verify` | <= 1e-3 mm; 100% clean | 51.443 ms (1/1 tests) | **PASS** | M4.3 |
| `L-03` | 2D irregular nesting utilization on ESICUP instances (60 s budget, seeded) | `MUST-MATCH` | `bench` | >= 95% best-known; bit-identical per seed | 72.868 ms (2/2 tests) | **PASS** | M4.3 |
| `L-04` | Hide nesting with defect-zone avoidance & grain-angle lock | `BEAT` | `verify` | 0 defect overlaps; grain within +/-1 deg | 360.248 ms (1/1 tests) | **PASS** | M4.3 |
| `L-05` | Gusset perimeter match & 1:1 stitch-hole pairing | `BEAT` | `verify` | Perimeter <= 0.05 mm; equal hole counts | 10.231 ms (2/2 tests) | **PASS** | M4.3 |
| `A-01` | Mate coverage vs R6 §2.2 (11 core + tangent, rigid, planar, ball, slot, limits, rack-pinion, screw) | `MUST-MATCH` | `report_only` | All 19 MUST-MATCH mate types (G-07) | 19 count (1/1 tests) | **PASS** | M5.2 |
| `A-02` | 3D SE(3) mate solver linear & angular residual | `MUST-MATCH` | `verify` | <= 1e-6 mm, <= 1e-6 rad (horology) | 0.000001 mm (4/4 tests) | **PASS** | M5.2 |
| `A-03` | Capacity: 500 instanced parts orbit frame rate (synthetic proxy in IB3; real instanced in M5.1) | `MUST-MATCH` | `bench` | >= 30 FPS on desktop | 97.73 fps (median of 5; real 500-part OCCT instanced assembly (M5.1; 5 OCCT prototypes, 39,808,400 tris on ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0))) | **PASS** | M5.1 (proxy INFRA-BENCH-3) |
| `A-04` | Capacity: 2,000 and 10,000 parts | `DECLARED-GAP` | `report_only` | Report only (browser wasm32 4 GB cap) | 2000 count (DECLARED-GAP report-only: 2,000-part DAG + locateShape buildMs=14.23, peakHeapGb=0.1250) | **PASS** | M5.1 |
| `A-05` | Exact B-Rep interference overlap volume vs closed form; zero false clashes at tangent contact | `MUST-MATCH` | `verify` | <= 1e-5 mm^3; 0 false clashes | 0.00001 mm3 (1/1 tests) | **PASS** | M5.2 |
| `A-06` | Parallel-axis assembly mass/CoM/inertia rollup vs closed form | `MUST-MATCH` | `verify` | Rel <= 1e-6 (ratchet to 1e-8) | 0.000001 ratio (1/1 tests) | **PASS** | M5.1 |
| `A-07` | BOM quantities & XCAF STEP AP242 hierarchy round trip (names, colors, placements) | `MUST-MATCH` | `verify` | Exact BOM; placement <= 1e-6 mm | 0.000001 mm (1/1 tests) | **PASS** | M5.1 |
| `H-01` | True involute flank deviation from analytic curve at 50 radii (m = 0.05–10 mm) | `BEAT` | `verify` | <= 1e-5 mm (beats native SW/Fusion; matches GearTrax) | 0.00000788 mm (3/3 tests) | **PASS** | M6.1 |
| `H-02` | NIHS 20-02 epicycloidal watch wheel & pinion coverage | `BEAT` | `verify` | Full verified table after licensed cross-check (ADR 007 spike) | 100 pct (1/1 tests) | **PASS** | M6.1 |
| `H-03` | m = 0.05 mm watch gear pair: valid solids, 0 interference across mesh cycle, STEP round trip | `BEAT` | `verify` | Valid; overlap 0; vol delta <= 1e-5 mm^3 | 1e-9 mm3 (2/2 tests) | **PASS** | M6.1 |
| `H-04` | Tolerance stack-up (worst-case, RSS, Cp, Cpk) vs closed form | `BEAT` | `verify` | Error <= 1e-9 | 3.045 ms (4/4 tests) | **PASS** | M6.2 |
| `H-05` | ISO 286 limits/fits (H7, g6, f7, p6) against normative tables (1–500 mm) | `MUST-MATCH` | `verify` | 100% exact table match | 7.669 ms (3/3 tests) | **PASS** | M6.2 |
| `H-06` | Sub-threshold feature export warning report (< 0.020 mm VDA 4955 threshold) | `BEAT` | `verify` | Report emitted; exact count matches fixture | 100 pct (1/1 tests) | **PASS** | M6.1 |
| `X-01` | STEP (AP203/AP214/AP242) syntax, schema header & independent reader re-import | `MUST-MATCH` | `verify` | 0 errors on 30 exports | 749.739 ms (1/1 tests) | **PASS** | M3.3 |
| `X-02` | STEP AP242 CAx-IF geometric validation properties (volume, area, centroid via TS post-processor, Q8) | `MUST-MATCH` | `verify` | Written & self-consistent <= 1e-6 rel | 26.817 ms (2/2 tests) | **PASS** | M3.3 |
| `X-06` | DXF R12/R2000 structure, units header, true arcs, third-party audit (biarc BEAT facet) | `MUST-MATCH` | `verify` | 0 audit errors; biarc deviation <= profile chord tol | 50.08 ms (1/1 tests) | **PASS** | M3.2 |
| `X-07` | SVG 1:1 true scale: mm viewBox, closed paths, LightBurn semantic layer palette | `BEAT` | `verify` | Bounds <= 1e-4 mm; 100% closed | 21.541 ms (1/1 tests) | **PASS** | M3.2 |
| `X-08` | Laser kerf compensation (50 x 30 mm plate + 10 mm hole at 0.20 mm kerf + collapse check) | `MUST-MATCH` | `verify` | +/-1e-4 mm; KERF_FEATURE_COLLAPSED fires | 25.419 ms (1/1 tests) | **PASS** | M3.2 |
| `X-09` | STEP export -> import -> export idempotence | `BEAT` | `verify` | Geometric equality <= 1e-6 mm; bytes stable on 2nd pass | 197.228 ms (1/1 tests) | **PASS** | M3.3 |
| `X-10` | STL / 3MF export honors chord tolerance & watertightness (G-05) | `MUST-MATCH` | `verify` | Chord error <= setting; 0 open edges | 576.437 ms (1/1 tests) | **PASS** | M3.3 |
| `X-11` | DXF import to sketch (G-06) & STEP import as editable body (G-05) | `MUST-MATCH` | `verify` | 20-file corpus geometry error <= 1e-6 mm | 140.685 ms (2/2 tests) | **PASS** | M3.2 (DXF) / M3.3 (STEP) |
| `X-13` | Profile-scaled PDQ check (tiny edges, gaps, slivers, self-intersection) on every export | `MUST-MATCH` | `verify` | 0 violations at 0.020 mm (machining/leather), minFeatureSizeMm (horology) | 14.648 ms (4/4 tests) | **PASS** | INFRA-BENCH-2 |
| `X-14` | HPGL/PLT 40 plu/mm scaling & drag-knife tip path reconstruction | `BEAT` | `verify` | Exact scale; corner error <= 0.05 mm | 0.03 mm (1/1 tests) | **PASS** | M4.4 |
| `C-10` | Drag-knife & tangential-knife CAM toolpaths | `BEAT` | `verify` | Per X-14 (<= 0.05 mm) | 0.015 mm (1/1 tests) | **PASS** | M4.4 / M7.1 |
| `P-01` | Cached app load to first interactive ready frame | `BEAT` | `bench` | <= 1.0 s | 272.485 ms (median of 5; p95=396.966 ms; ADR 011 §3 desktop ratchet <=1000 ms) | **PASS** | INFRA-BENCH-3 |
| `P-02` | Kernel WASM init (Node in IB1b; browser Web Worker in IB3) | `BEAT` | `bench` | <= 800 ms | 136.62 ms (median of 5; Browser Worker med=136.62 ms (p95=139.555 ms); Node cold med=90.707 ms) | **PASS** | INFRA-BENCH-1b (Node) / INFRA-BENCH-3 (Worker) |
| `P-03` | Single feature rebuild (extrude + cut on 100-face body), p95 | `MUST-MATCH` | `bench` | <= 50 ms | 23.532 ms (median of 9; stat=p95; med=21.521ms; baseFaces=102) | **PASS** | INFRA-BENCH-1b |
| `P-04` | Full rebuild of 100-feature parametric part | `MUST-MATCH` | `bench` | <= 3 s | 150.42 ms (median of 5; 100 features cold rebuild; p95=152.49ms) | **PASS** | INFRA-BENCH-1b |
| `P-05` | Edit last feature with warm evaluation cache | `MUST-MATCH` | `bench` | <= 100 ms | 1.566 ms (median of 9; 100-feature warm edit feat-100; p95=1.787ms) | **PASS** | INFRA-BENCH-1b |
| `P-06` | Fillet 50 edges on 200-face solid body | `MUST-MATCH` | `bench` | <= 1 s | 343.305 ms (median of 5; 50 edges on 206-face solid; p95=348.022ms) | **PASS** | INFRA-BENCH-1b |
| `P-07` | Boolean operation between two ~500-face bodies | `MUST-MATCH` | `bench` | <= 500 ms | 451.793 ms (median of 5; union 502-face + 502-face; p95=454.231ms) | **PASS** | INFRA-BENCH-1b |
| `P-08` | Tessellation throughput (triangles/sec) | `MUST-MATCH` | `bench` | Record baseline on first run, then ratchet | 123589 tri/s (median of 5; 253120 tris/run; p05=121988 tri/s) | **PASS** | INFRA-BENCH-1b |
| `P-09` | Viewport orbit frame rate at 1 M triangles | `MUST-MATCH` | `bench` | >= 60 FPS | 2797.05 fps (median of 5; 1,006,000 tris on ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0)) | **PASS** | INFRA-BENCH-3 |
| `P-10` | Viewport orbit frame rate at 500 parts / 5 M triangles (synthetic proxy in IB3; real in M5.1) | `MUST-MATCH` | `bench` | >= 30 FPS | 97.73 fps (median of 5; real 500-part OCCT instanced assembly (M5.1; 5 OCCT prototypes, 39,808,400 tris on ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0))) | **PASS** | M5.1 (proxy INFRA-BENCH-3) |
| `P-11` | Viewport hover pick latency (face & edge pickers) | `MUST-MATCH` | `bench` | <= 16 ms | 0.79 ms (median of 5; face med=0.78 ms (p95=1.13 ms); edge med=0.79 ms (p95=1.422 ms)) | **PASS** | INFRA-BENCH-3 |
| `P-12` | Peak WASM linear heap on 500-part assembly | `MUST-MATCH` | `bench` | <= 2.5 GB (4 GB wasm32 cap) | 0.125 GB (500 instances (12 prototypes), peakHeapBytes=134217728, locateMs=6.41) | **PASS** | M5.1 |
| `P-13` | Leaked WASM & JS shape handles after any test/bench suite (#handles & occt.shapeCount) | `MUST-MATCH` | `verify` | 0 | 22.033 ms (4/4 tests) | **PASS** | INFRA-BENCH-1a |
| `P-14` | STEP export (500 parts) & STEP import (50 MB) latency | `MUST-MATCH` | `bench` | <= 20 s export; <= 60 s import | 357.181 ms (exportMs=357.18 (<=20000); importMs=211.98 (<=60000); stepBytes=1032453) | **PASS** | M5.1 |
| `P-15` | Exact B-Rep interference check across 500-part assembly | `MUST-MATCH` | `bench` | <= 10 s | 44.474 ms (medianMs=44.47; p95Ms=50.24; cullRatio=99.990%; candidates=12/124750; distEvals=12; boolEvals=12; clashes=2; tangents=10; peakHeapBytes=134217728 (0.1250 GB <= 2.5 GB); dense482StressMs=2191.53 (candidates=482, clashes=404)) | **PASS** | M5.2 |
| `P-16` | Undo / redo latency with warm cache | `MUST-MATCH` | `bench` | <= 50 ms | 0.828 ms (median of 10; undo med=0.241ms; redo med=1.076ms; p95=1.2ms) | **PASS** | INFRA-BENCH-1b |
| `P-17` | Main-thread long tasks (> 50 ms) during any Worker operation | `BEAT` | `bench` | 0 | 0 count (median of 5; 0 long tasks (>50 ms) across 5 Worker-op cycles) | **PASS** | INFRA-BENCH-3 |
| `P-18` | Initial download size (post-build, static Brotli q=11, Q7): app JS + kernel WASM | `BEAT` | `verify` | <= 0.5 MB JS + <= 5 MB WASM | 5.077 MB (JS 0.457 MB (<=0.5 MB); WASM 4.620 MB (<=5.0 MB)) | **PASS** | INFRA-BENCH-1b |
| `D-01` | Orthographic HLR projection edge positions vs 3D model | `MUST-MATCH` | `verify` | <= 1e-4 mm | 1.01e-7 mm (1/1 tests) | **PASS** | M5.3 |
| `E-01` | Full offline reload & zero-account execution after first load (PWA Service Worker, Q8) | `BEAT` | `verify` | 100% functional offline after reload | 100 pct (1/1 tests) | **PASS** | INFRA-BENCH-3 |
| `E-03` | Save/open round trip, autosave & crash recovery across 50 killed-tab tests (Q5 / G-04) | `MUST-MATCH` | `verify` | 0 data loss in 50 kill tests | 0 count (1/1 tests) | **PASS** | INFRA-PERSIST-1 |
| `E-04` | Document schemaVersion versioning & forward migration (Q5 / G-04) | `MUST-MATCH` | `verify` | All older fixture versions open cleanly | 100 pct (1/1 tests) | **PASS** | INFRA-PERSIST-1 |
| `E-05` | Playwright E2E runs with 0 console, page & WebGL errors | `MUST-MATCH` | `verify` | 0 errors on every slice | 0 count (24/24 tests) | **PASS** | Every slice (baseline M0) |
| `Q-03` | Fresh-seed property-based invariants (solver + booleans) & permanent regression log | `BEAT` | `verify` | 100% pass on fresh seed every run; 0 unfixed failing seeds | 39.054 ms (17/17 tests) | **PASS** | HARDEN-3 |

## Declared Gaps (8)

| ID | Metric | Gap Reason | Owner Milestone |
| :--- | :--- | :--- | :--- |
| `S-06` | Large sketch: 1,000 coupled variables (dense TS SVD limit until optional planegcs adapter) | Dense pure-TS Jacobi SVD is O(mn^2); optional @salusoft89/planegcs sparse adapter deferred to M4+ per ADR 005. | M4+ |
| `A-04` | Capacity: 2,000 and 10,000 parts | Browser wasm32 4 GB memory ceiling [A] and incomplete Safari Memory64 support; owner settled 500 parts >= 30 FPS as MUST-MATCH. | M5.1 |
| `A-09` | Rigid-body dynamics (forces, contact, friction, springs) | Outside NORTH-STAR.md mission (kinematic motion + collision verification are covered in M6.3). | — |
| `H-07` | Turning / Swiss-type CAM for watch arbors, pinions & screws (Q4 / G-09) | Excluded from native CAM scope per Q4 / G-09; watch arbors, pinions, and screws use Tier-1 STEP AP242 + setup sheet handoff. | — |
| `X-04` | Semantic PMI / GD&T embedded in STEP AP242 | occt-wasm@5.18.1 does not bind XCAFDoc_DimTolTool; mitigated via companion setup-sheet.json/.md in M3.3. | M3.3 |
| `X-12` | Proprietary formats (Parasolid, SLDPRT, F3D, CATIA, DWG) & legacy IGES | Parasolid, SLDPRT, F3D, CATIA, NX, and DWG are proprietary/licensed formats; IGES is legacy superseded by STEP AP242. | — |
| `C-11` | Physical cut accuracy on a real CNC/laser machine | Machine/spindle/fixturing dependent; verified manually by owner in shop, not CI-testable. | — |
| `D-02` | Full dimensioned 2D drawings (sections, details, title blocks, BOM tables; Q3 / G-08) | Deferred per Q3 / G-08 to keep focus on core 3D/Leather/Horology/CAM verticals; M5.3 ships exact orthographic HLR DXF/SVG (D-01). | — |

## Not Yet Measured (25)

| ID | Metric | Tier | Gate | Status | Owner Milestone |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `S-06` | Large sketch: 1,000 coupled variables (dense TS SVD limit until optional planegcs adapter) | `DECLARED-GAP` | `bench` | not yet measured | M4+ |
| `F-02` | Fusion 360 Gallery test-split replay (1,725 designs): body count & volume vs Fusion STEP | `MUST-MATCH` | `bench` | not yet measured | INFRA-BENCH-2 |
| `A-08` | Kinematic sweep: gear-train ratio end to end & cam follower vs lift table | `MUST-MATCH` | `verify` | not yet measured | M6.3 |
| `A-09` | Rigid-body dynamics (forces, contact, friction, springs) | `DECLARED-GAP` | `report_only` | not yet measured | — |
| `H-07` | Turning / Swiss-type CAM for watch arbors, pinions & screws (Q4 / G-09) | `DECLARED-GAP` | `report_only` | not yet measured | — |
| `X-03` | Import NIST MBE PMI CTC/FTC/STC geometry & compare to embedded validation properties | `MUST-MATCH` | `verify` | not yet measured | INFRA-BENCH-2 |
| `X-04` | Semantic PMI / GD&T embedded in STEP AP242 | `DECLARED-GAP` | `report_only` | not yet measured | M3.3 |
| `X-05` | ABC dataset sample (1,000 pinned STEP models): import, validity, tessellation, 0 leaks | `MUST-MATCH` | `bench` | not yet measured | INFRA-BENCH-2 |
| `X-12` | Proprietary formats (Parasolid, SLDPRT, F3D, CATIA, DWG) & legacy IGES | `DECLARED-GAP` | `report_only` | not yet measured | — |
| `C-01` | CAM strategy coverage vs R6 §2.2 MUST-MATCH rows (incl. G-10 rest, pencil, thread-mill) | `MUST-MATCH` | `report_only` | not yet measured | M7.1–M7.2 |
| `C-02` | Toolpath deviation from true surface on sphere, torus, freeform | `MUST-MATCH` | `verify` | not yet measured | M7.1 |
| `C-03` | True circular arcs preserved as G2/G3 on circular geometry | `MUST-MATCH` | `verify` | not yet measured | M7.1 |
| `C-04` | Virtual cut of NAS 979 cone frustum & ISO 10791-7 Annex A S-piece vs model | `MUST-MATCH` | `bench` | not yet measured | M7.2 |
| `C-05` | Stock simulation gouge check across 10 test parts | `MUST-MATCH` | `verify` | not yet measured | M7.1 |
| `C-06` | Adaptive clearing maximum tool engagement angle on test pocket | `MUST-MATCH` | `verify` | not yet measured | M7.1 |
| `C-07` | Post-processor golden files & forward-kinematic back-plot across 8 dialects (breadth declared gap) | `MUST-MATCH` | `verify` | not yet measured | M7.3 |
| `C-08` | 5-axis holder & fixture collision detection (G-code Vericut sub-facet declared gap) | `MUST-MATCH` | `verify` | not yet measured | M7.2 |
| `C-09` | Compute time: 3-axis parallel finish, 100 x 100 mm, 0.1 mm stepover | `MUST-MATCH` | `bench` | not yet measured | M7.1 |
| `C-11` | Physical cut accuracy on a real CNC/laser machine | `DECLARED-GAP` | `report_only` | not yet measured | — |
| `D-02` | Full dimensioned 2D drawings (sections, details, title blocks, BOM tables; Q3 / G-08) | `DECLARED-GAP` | `report_only` | not yet measured | — |
| `E-02` | Identical deterministic outputs (K-08) on Linux, macOS, and Windows Chromium | `BEAT` | `report_only` | not yet measured | INFRA-BENCH-3 |
| `Q-01` | Pure-TS kernel mutation score (StrykerJS; Phase 2 adds adapter) | `MUST-MATCH` | `bench` | not yet measured | HARDEN-1 |
| `Q-02` | Headless domain + @sjcad/app unit line/branch coverage (V8) | `MUST-MATCH` | `verify` | not yet measured | HARDEN-1 / HARDEN-2 |
| `Q-04` | Workspace ESLint + typescript-eslint static gate | `MUST-MATCH` | `verify` | not yet measured | HARDEN-4 |
| `Q-05` | Scripted hands-on visual verification (01..current milestone, zero browser test-hook globals, blank-draw failure-proved) | `MUST-MATCH` | `bench` | not yet measured | HANDSON-1a / HANDSON-1b |
