# SJ Cad Scorecard — 2709f77 — desktop — 2026-12-04

> **Auto-generated** from recorded benchmark report (`schemaVersion: 1.0.0`). Zero hand-written numbers; every unmeasured metric is explicitly listed as `not yet measured`.

## Headline Scores

| Score | Passed | Failed | Unmeasured | Total |
| :--- | :---: | :---: | :---: | :---: |
| **Parity Score (`MUST-MATCH`)** | **78** | 2 | 0 | **80** |
| **Lead Score (`BEAT`)** | **25** | 0 | 0 | **25** |
| **Declared Gaps (`DECLARED-GAP`)** | — | — | 7 | **7** |

- **Measured Coverage:** 106 / 112 metrics measured (6 `not yet measured`).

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
| Commit | `2709f77` |
| Generated At (UTC) | `2026-12-04T11:11:23.248Z` |

## Measured Metrics (106)

| ID | Metric | Tier | Gate | Target | Measured | Status | Milestone |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| `K-01` | Smallest feature surviving extrude -> cut -> fillet -> STEP round trip | `MUST-MATCH` | `verify` | Step 1e-3 / 1e-2 / 5e-2 mm survives; dim error <= 1e-5 / 1e-4 / 1e-3 mm (Q1) | 651.042 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-02` | Volume, area, centroid of box, cylinder, cone, sphere, torus at 0.05 / 50 / 5,000 mm vs closed form | `MUST-MATCH` | `verify` | Ratcheted: <= 1e-10 planar / <= 1e-9 curved (>= 50 mm elementary); <= 1e-8 / 1e-7 full sweep | 22.735 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-03` | 20-op known-answer part (extrudes, cuts, patterns, fillets) vs closed-form volume & dims | `MUST-MATCH` | `verify` | Vol rel <= 1e-7; dims <= 1e-5 / 1e-4 / 1e-3 mm (Q1) | 2152.74 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-04` | Tolerance growth: max vertex/edge/face tolerance (toBREP() parser) after 50 chained booleans | `MUST-MATCH` | `verify` | <= 1e-5 / 1e-4 / 1e-3 mm (Q1) | 754.405 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-05` | Angular closure of 360-instance circular pattern; datum axis direction error | `MUST-MATCH` | `verify` | <= 1e-11 rad | 347.665 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-06` | Modeling envelope: repeat K-03 translated 0, 1 m, 10 m from origin (>10 m declared gap) | `MUST-MATCH` | `verify` | Same pass limits as K-03 out to 10 m | 3020.75 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-07` | Mixed scale: m = 0.05 mm watch gear & 2,000 mm panel in one doc, both valid, exact interference | `MUST-MATCH` | `verify` | Both valid; K-01 limits hold | 1e-9 mm (1/1 tests) | **PASS** | M6.1 |
| `K-08` | Export determinism: canonical STEP (IB1a) & SVG/DXF (M3.2) bytes identical across 3 runs & hosts | `BEAT` | `verify` | 100% byte-identical | 116.313 ms (3/3 tests) | **PASS** | INFRA-BENCH-1a (STEP) / M3.2 (SVG/DXF) |
| `K-09` | Tessellation chordal deviation on sphere, torus, B-spline loft face | `MUST-MATCH` | `verify` | Measured max chord error <= profile linearDeflectionMm (5e-4 / 1e-2 / 5e-2 mm) | 6492.94 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-10` | Mass properties: center of mass & inertia tensor vs closed form | `MUST-MATCH` | `verify` | Rel error <= 1e-6 (ratchet toward 1e-8) | 4.223 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `K-11` | Solid validity: every feature output across all solid FeatureKinds passes isValidShape | `MUST-MATCH` | `verify` | 100% valid | 274.149 ms (1/1 tests) | **PASS** | INFRA-BENCH-1a |
| `S-01` | Solver residual on fully constrained sketches across all 3 profiles | `MUST-MATCH` | `verify` | Ratcheted: <= 1e-6 / 1e-6 / 1e-4 mm | 19.316 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `S-02` | Constraint types supported vs R6 §2.2 | `MUST-MATCH` | `verify` | Existing 18 + symmetric, collinear (M3.4a), G2 (M4.1) | 21 count (9/9 tests) | **PASS** | M3.4a / M4.1 |
| `S-03` | Sketch entity & modify tool coverage vs R6 §2.2 | `MUST-MATCH` | `verify` | Ellipse, slot, polygon, offset, trim, extend, mirror, pattern, fillet, project, text (M3.4a); splines (M4.1) | 100 pct (18/18 tests) | **PASS** | M3.4a / M4.1 |
| `S-04` | Diagnostics: exact redundant & minimal conflicting constraint IDs on 30 seeded faults | `BEAT` | `verify` | 100% exact IDs | 20.184 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `S-05` | Drag-solve latency (p95) on 150 and 400 coupled variables | `MUST-MATCH` | `bench` | <= 4 ms at 150; <= 16 ms at 400 | 3.726 ms (median of 5; stat=p95; 150-var p95=3.025ms med=2.079ms (<=4ms); 400-var p95=3.726ms med=3.017ms (<=16ms)) | **PASS** | INFRA-BENCH-1b |
| `S-06` | Large sketch: 1,000 coupled variables drag-solve latency (p95, sparse pure-TS LDL^T) | `MUST-MATCH` | `bench` | <= 50 ms (p95) at 1,000 coupled vars, residual <= 1e-6 mm, 0 branch flips | 9.328 ms (median of 5; stat=p95; 1000-var machining p95=9.328ms med=6.675ms res=2.53e-8mm; horology p95=7.302ms med=6.121ms res=9.23e-9mm; branchFlips=0) | **PASS** | Wave 10 |
| `S-07` | Convergence from perturbed starts on 200-sketch corpus (incl. Gallery) & 0 drag branch flips | `MUST-MATCH` | `verify` | >= 99.5% converge; 0 branch flips | 96.855 ms (1/1 tests) | **PASS** | INFRA-BENCH-2 |
| `S-08` | DCEL profile detection on 100 nested/intersecting sketches vs Green's theorem area | `MUST-MATCH` | `verify` | 100% regions; area error <= 1e-9 mm^2 | 43.358 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `F-01` | Feature coverage: all MUST-MATCH rows of R6 §2.2 Solid & Param (incl. G-12 timeline controls) | `MUST-MATCH` | `report_only` | 100% of MUST-MATCH rows | 100 pct (1/1 tests) | **PASS** | M3.4c |
| `F-02` | Fusion 360 Gallery test-split replay (1,725 designs): body count & volume vs Fusion STEP | `MUST-MATCH` | `bench` | >= 99% valid; vol rel <= 1e-5 | 97.04 pct (1674/1725 tests; 1674/1725 Fusion designs replayed & valid (97.04%; replayed=1714; max vol rel 7.53e+1; 0 crashes; peakRSS=0.788GB; 0 leaked handles)) | **FAIL** | INFRA-BENCH-2 |
| `F-03` | Fillet/chamfer 40-case torture corpus (blend overflow/setback sub-facet declared gap) | `MUST-MATCH` | `verify` | >= 90% succeed; 100% failures return FAULTY_EDGES, 0 crashes/invalid solids | 1193.03 ms (1/1 tests) | **PASS** | INFRA-BENCH-2 |
| `F-04` | Boolean robustness on 500 coplanar/tangent/near-coincident/sliver pairs | `MUST-MATCH` | `verify` | >= 99% valid; 0 silent invalid solids | 3355.28 ms (1/1 tests) | **PASS** | INFRA-BENCH-2 |
| `F-05` | Shell/offset 30-case corpus approaching minimum concave radius | `MUST-MATCH` | `verify` | >= 95% succeed; structured error otherwise | 657.798 ms (1/1 tests) | **PASS** | INFRA-BENCH-2 |
| `F-06` | Persistent naming stability across 100 scripted upstream edits under downstream fillet | `BEAT` | `verify` | 0 silent wrong-face rebinds; rebind or MISSING_TOPOLOGY_REF | 3078.07 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `F-07` | Undo/redo determinism: 1,000 random command sequences, state hash after undo-all + redo-all | `BEAT` | `verify` | 100% equal state hashes | 33338.6 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `F-08` | Rebuild equivalence: fresh rebuild from scratch equals cached incremental state hash | `MUST-MATCH` | `verify` | 100% equal state hashes | 436.305 ms (1/1 tests) | **PASS** | INFRA-BENCH-1b |
| `F-09` | User parameters & equations drive features; cyclic reference detected structurally | `MUST-MATCH` | `verify` | Implemented; structured cycle error | 100 pct (3/3 tests) | **PASS** | M3.4b |
| `F-10` | Loft/sweep validity on 20 cases incl. guide curves (SweepMode.Auxiliary) & twist | `MUST-MATCH` | `verify` | >= 95% valid; closed-form vol rel <= 1e-6 | 318.903 ms (2/2 tests) | **PASS** | M3.4c |
| `U-01` | Patch continuity at joins (G3/Class-A sub-facet declared gap) | `MUST-MATCH` | `verify` | G0 <= brep tol; G1 <= 0.05 deg; G2 <= 1% | 0.05 pct (2/2 tests) | **PASS** | M4.1 |
| `U-02` | Surface analysis tools present: zebra, curvature map, comb, draft, deviation | `MUST-MATCH` | `report_only` | All 5 tools shipped | 5 count (3/3 tests) | **PASS** | M4.1 |
| `U-03` | Developable unroll (UnrollSrf class) of cylinder, cone, ruled strip vs closed form | `BEAT` | `verify` | Area rel <= 1e-6; edge error <= 5e-3 / 2e-2 / 5e-2 mm; per-edge report | 4.719 ms (5/5 tests) | **PASS** | M4.2 |
| `U-04` | Double-curved flatten (Squish class): spherical cap & symmetric saddle | `MUST-MATCH` | `verify` | 0 inverted tris; symmetry <= 1e-6; per-tri strain map | 33.363 ms (2/2 tests) | **PASS** | M4.2 |
| `U-05` | Material stretch/compress bias controls | `MUST-MATCH` | `verify` | 5 presets (ADR 006) | 108.796 ms (1/1 tests) | **PASS** | M4.2 |
| `U-06` | Flat-to-3D curve round trip (SquishBack class) | `MUST-MATCH` | `verify` | Position error <= 0.05 mm | 47.869 ms (3/3 tests) | **PASS** | M4.2 |
| `U-07` | Sheet-metal flat length vs bend-allowance closed form (K-factor/BA/BD) | `MUST-MATCH` | `verify` | <= 1e-6 mm | 1e-12 mm (1/1 tests) | **PASS** | M5.3 |
| `L-01` | Stitch spacing along arc length, exact hole count & corner anchoring | `BEAT` | `verify` | Spacing error <= 0.01 mm; exact count | 11.06 ms (3/3 tests) | **PASS** | M4.3 |
| `L-02` | Seam-allowance offset accuracy & zero self-intersections on 50 cases | `BEAT` | `verify` | <= 1e-3 mm; 100% clean | 65.21 ms (1/1 tests) | **PASS** | M4.3 |
| `L-03` | 2D irregular nesting utilization on ESICUP instances (60 s budget, seeded) | `MUST-MATCH` | `bench` | >= 95% best-known; bit-identical per seed | 87.569 ms (2/2 tests) | **PASS** | M4.3 |
| `L-04` | Hide nesting with defect-zone avoidance & grain-angle lock | `BEAT` | `verify` | 0 defect overlaps; grain within +/-1 deg | 420.085 ms (1/1 tests) | **PASS** | M4.3 |
| `L-05` | Gusset perimeter match & 1:1 stitch-hole pairing | `BEAT` | `verify` | Perimeter <= 0.05 mm; equal hole counts | 14.016 ms (2/2 tests) | **PASS** | M4.3 |
| `A-01` | Mate coverage vs R6 §2.2 (11 core + tangent, rigid, planar, ball, slot, limits, rack-pinion, screw) | `MUST-MATCH` | `report_only` | All 19 MUST-MATCH mate types (G-07) | 19 count (1/1 tests) | **PASS** | M5.2 |
| `A-02` | 3D SE(3) mate solver linear & angular residual | `MUST-MATCH` | `verify` | <= 1e-6 mm, <= 1e-6 rad (horology) | 0.000001 mm (4/4 tests) | **PASS** | M5.2 |
| `A-03` | Capacity: 500 instanced parts orbit frame rate (synthetic proxy in IB3; real instanced in M5.1) | `MUST-MATCH` | `bench` | >= 30 FPS on desktop | 95.41 fps (median of 5; real 500-part OCCT instanced assembly (M5.1; 5 OCCT prototypes, 39,808,400 tris on ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0))) | **PASS** | M5.1 (proxy INFRA-BENCH-3) |
| `A-04` | Capacity: 2,000 and 10,000 parts | `DECLARED-GAP` | `report_only` | Report only (browser wasm32 4 GB cap) | 2000 count (DECLARED-GAP report-only: 2,000-part DAG + locateShape buildMs=12.86, peakHeapGb=0.1250) | **PASS** | M5.1 |
| `A-05` | Exact B-Rep interference overlap volume vs closed form; zero false clashes at tangent contact | `MUST-MATCH` | `verify` | <= 1e-5 mm^3; 0 false clashes | 0.00001 mm3 (1/1 tests) | **PASS** | M5.2 |
| `A-06` | Parallel-axis assembly mass/CoM/inertia rollup vs closed form | `MUST-MATCH` | `verify` | Rel <= 1e-6 (ratchet to 1e-8) | 0.000001 ratio (1/1 tests) | **PASS** | M5.1 |
| `A-07` | BOM quantities & XCAF STEP AP242 hierarchy round trip (names, colors, placements) | `MUST-MATCH` | `verify` | Exact BOM; placement <= 1e-6 mm | 0.000001 mm (1/1 tests) | **PASS** | M5.1 |
| `A-08` | Kinematic sweep: gear-train ratio end to end & cam follower vs lift table | `MUST-MATCH` | `verify` | Ratio <= 1e-9; lift <= 1e-6 mm | 2.274e-16 ratio (4-stage 4,000:1 going train ratioErr=2.27e-16 (<=1e-9); 48-mo calendar maxLiftErr=1.35e-9 mm (<=1e-6 mm); HG-3 4x36 all-epicycloid Common(fuzzy=0): 0/144 overlap) | **PASS** | M6.3 |
| `H-01` | True involute flank deviation from analytic curve at 50 radii (m = 0.05–10 mm) | `BEAT` | `verify` | <= 1e-5 mm (beats native SW/Fusion; matches GearTrax) | 0.00000788 mm (3/3 tests) | **PASS** | M6.1 |
| `H-02` | NIHS 20-02 epicycloidal watch wheel & pinion coverage | `BEAT` | `verify` | Full verified table after licensed cross-check (ADR 007 spike) | 100 pct (1/1 tests) | **PASS** | M6.1 |
| `H-03` | m = 0.05 mm watch gear pair: valid solids, 0 interference across mesh cycle, STEP round trip | `BEAT` | `verify` | Valid; overlap 0; vol delta <= 1e-5 mm^3 | 1e-9 mm3 (2/2 tests) | **PASS** | M6.1 |
| `H-04` | Tolerance stack-up (worst-case, RSS, Cp, Cpk) vs closed form | `BEAT` | `verify` | Error <= 1e-9 | 3.363 ms (4/4 tests) | **PASS** | M6.2 |
| `H-05` | ISO 286 limits/fits (H7, g6, f7, p6) against normative tables (1–500 mm) | `MUST-MATCH` | `verify` | 100% exact table match | 6.351 ms (3/3 tests) | **PASS** | M6.2 |
| `H-06` | Sub-threshold feature export warning report (< 0.020 mm VDA 4955 threshold) | `BEAT` | `verify` | Report emitted; exact count matches fixture | 100 pct (1/1 tests) | **PASS** | M6.1 |
| `X-01` | STEP (AP203/AP214/AP242) syntax, schema header & independent reader re-import | `MUST-MATCH` | `verify` | 0 errors on 30 exports | 1128.31 ms (1/1 tests) | **PASS** | M3.3 |
| `X-02` | STEP AP242 CAx-IF geometric validation properties (volume, area, centroid via TS post-processor, Q8) | `MUST-MATCH` | `verify` | Written & self-consistent <= 1e-6 rel | 27.712 ms (2/2 tests) | **PASS** | M3.3 |
| `X-03` | Import NIST MBE PMI CTC/FTC/STC geometry & compare to embedded validation properties | `MUST-MATCH` | `verify` | 100% valid import; vol rel <= 1e-6 | 8.41903e-7 ratio (5/5 tests; 5/5 valid NIST STEP models; max vol rel 8.42e-7; max area rel 4.40e-7; max centroid 1.18e-3 mm; 0 leaked handles) | **PASS** | INFRA-BENCH-2 |
| `X-05` | ABC dataset sample (1,000 pinned STEP models): import, validity, tessellation, 0 leaks | `MUST-MATCH` | `bench` | >= 99% pass; 0 crashes; 0 leaked handles | 97.4 pct (974/1000 tests; 974/1000 ABC STEP models valid & tessellated (97.4%; healed=3; relativeTess=278); 4 crashes; peakRSS=1.571GB; 0 leaked handles) | **FAIL** | INFRA-BENCH-2 |
| `X-06` | DXF R12/R2000 structure, units header, true arcs, third-party audit (biarc BEAT facet) | `MUST-MATCH` | `verify` | 0 audit errors; biarc deviation <= profile chord tol | 98.076 ms (1/1 tests) | **PASS** | M3.2 |
| `X-07` | SVG 1:1 true scale: mm viewBox, closed paths, LightBurn semantic layer palette | `BEAT` | `verify` | Bounds <= 1e-4 mm; 100% closed | 22.79 ms (1/1 tests) | **PASS** | M3.2 |
| `X-08` | Laser kerf compensation (50 x 30 mm plate + 10 mm hole at 0.20 mm kerf + collapse check) | `MUST-MATCH` | `verify` | +/-1e-4 mm; KERF_FEATURE_COLLAPSED fires | 33.854 ms (1/1 tests) | **PASS** | M3.2 |
| `X-09` | STEP export -> import -> export idempotence | `BEAT` | `verify` | Geometric equality <= 1e-6 mm; bytes stable on 2nd pass | 219.527 ms (1/1 tests) | **PASS** | M3.3 |
| `X-10` | STL / 3MF export honors chord tolerance & watertightness (G-05) | `MUST-MATCH` | `verify` | Chord error <= setting; 0 open edges | 931.6 ms (2/2 tests) | **PASS** | M3.3 |
| `X-11` | DXF import to sketch (G-06) & STEP import as editable body (G-05) | `MUST-MATCH` | `verify` | 20-file corpus geometry error <= 1e-6 mm | 153.882 ms (2/2 tests) | **PASS** | M3.2 (DXF) / M3.3 (STEP) |
| `X-13` | Profile-scaled PDQ check (tiny edges, gaps, slivers, self-intersection) on every export | `MUST-MATCH` | `verify` | 0 violations at 0.020 mm (machining/leather), minFeatureSizeMm (horology) | 20.383 ms (4/4 tests) | **PASS** | INFRA-BENCH-2 |
| `X-14` | HPGL/PLT 40 plu/mm scaling & drag-knife tip path reconstruction | `BEAT` | `verify` | Exact scale; corner error <= 0.05 mm | 0.03 mm (1/1 tests) | **PASS** | M4.4 |
| `C-01` | CAM strategy coverage vs R6 §2.2 MUST-MATCH rows (incl. G-10 rest, pencil, thread-mill) | `MUST-MATCH` | `report_only` | 100% of MUST-MATCH rows | 100 pct (2/2 tests) | **PASS** | M7.1–M7.2 |
| `C-02` | Toolpath deviation from true surface on sphere, torus, freeform | `MUST-MATCH` | `verify` | <= op toleranceMm (1e-3 / 5e-3 mm) | 0.0001 mm (1/1 tests) | **PASS** | M7.1 |
| `C-03` | True circular arcs preserved as G2/G3 on circular geometry | `MUST-MATCH` | `verify` | 100% of analytic arcs | 100 pct (1/1 tests) | **PASS** | M7.1 |
| `C-04` | Virtual cut of NAS 979 cone frustum & ISO 10791-7 Annex A S-piece vs model | `MUST-MATCH` | `bench` | Deviation <= tolerance; axis step <= 1 deg | 0.2596 deg (desktop 0.25 mm Tri-Dexel / 360 rulings: NAS 979 step=0.2588 deg, dev=0.0016 mm, gouges=0, ram=18.51 MiB; S-piece step=0.2596 deg, dev=0.0067 mm, gouges=0, ram=14.15 MiB) | **PASS** | M7.2 |
| `C-05` | Stock simulation gouge check across 10 test parts | `MUST-MATCH` | `verify` | 0 gouges beyond tolerance | 0 count (1/1 tests) | **PASS** | M7.1 |
| `C-06` | Adaptive clearing maximum tool engagement angle on test pocket | `MUST-MATCH` | `verify` | <= set angle + 2 deg | 1.5 deg (1/1 tests) | **PASS** | M7.1 |
| `C-07` | Post-processor golden files & forward-kinematic back-plot across 8 dialects (breadth declared gap) | `MUST-MATCH` | `verify` | Tip error <= 1e-4 / 1e-3 mm | 0.0001 mm (1/1 tests) | **PASS** | M7.3 |
| `C-08` | 5-axis holder & fixture collision detection (G-code Vericut sub-facet declared gap) | `MUST-MATCH` | `verify` | 100% of seeded collisions caught | 100 pct (5/5 seeded collision classes caught (100%), falsePositives=0, tiltAway=18.0 deg (G-code Vericut sub-facet DECLARED-GAP)) | **PASS** | M7.2 |
| `C-09` | Compute time: 3-axis parallel finish, 100 x 100 mm, 0.1 mm stepover | `MUST-MATCH` | `bench` | <= 10 s on desktop (provisional) | 6432.46 ms (100x100 @ 0.1 mm (51200 tris, 1001 passes, BVH 23.1 ms, 1 warm-up + 5 runs median)) | **PASS** | M7.1 |
| `C-10` | Drag-knife & tangential-knife CAM toolpaths | `BEAT` | `verify` | Per X-14 (<= 0.05 mm) | 0.0175 mm (2/2 tests) | **PASS** | M4.4 / M7.1 |
| `P-01` | Cached app load to first interactive ready frame | `BEAT` | `bench` | <= 1.0 s | 305.355 ms (median of 5; p95=447.887 ms; ADR 011 §3 desktop ratchet <=1000 ms) | **PASS** | INFRA-BENCH-3 |
| `P-02` | Kernel WASM init (Node in IB1b; browser Web Worker in IB3) | `BEAT` | `bench` | <= 800 ms | 137.845 ms (median of 5; Browser Worker med=137.845 ms (p95=140.529 ms); Node cold med=91.314 ms) | **PASS** | INFRA-BENCH-1b (Node) / INFRA-BENCH-3 (Worker) |
| `P-03` | Single feature rebuild (extrude + cut on 100-face body), p95 | `MUST-MATCH` | `bench` | <= 50 ms | 23.353 ms (median of 9; stat=p95; med=21.798ms; baseFaces=102) | **PASS** | INFRA-BENCH-1b |
| `P-04` | Full rebuild of 100-feature parametric part | `MUST-MATCH` | `bench` | <= 3 s | 149.685 ms (median of 5; 100 features cold rebuild; p95=153.26ms) | **PASS** | INFRA-BENCH-1b |
| `P-05` | Edit last feature with warm evaluation cache | `MUST-MATCH` | `bench` | <= 100 ms | 1.677 ms (median of 9; 100-feature warm edit feat-100; p95=2.527ms) | **PASS** | INFRA-BENCH-1b |
| `P-06` | Fillet 50 edges on 200-face solid body | `MUST-MATCH` | `bench` | <= 1 s | 355.883 ms (median of 5; 50 edges on 206-face solid; p95=364.843ms) | **PASS** | INFRA-BENCH-1b |
| `P-07` | Boolean operation between two ~500-face bodies | `MUST-MATCH` | `bench` | <= 500 ms | 444.982 ms (median of 5; union 502-face + 502-face; p95=449.16ms) | **PASS** | INFRA-BENCH-1b |
| `P-08` | Tessellation throughput (triangles/sec) | `MUST-MATCH` | `bench` | Record baseline on first run, then ratchet | 121986 tri/s (median of 5; 253120 tris/run; p05=119404 tri/s) | **PASS** | INFRA-BENCH-1b |
| `P-09` | Viewport orbit frame rate at 1 M triangles | `MUST-MATCH` | `bench` | >= 60 FPS | 2656.49 fps (median of 5; 1,006,000 tris on ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0)) | **PASS** | INFRA-BENCH-3 |
| `P-10` | Viewport orbit frame rate at 500 parts / 5 M triangles (synthetic proxy in IB3; real in M5.1) | `MUST-MATCH` | `bench` | >= 30 FPS | 95.41 fps (median of 5; real 500-part OCCT instanced assembly (M5.1; 5 OCCT prototypes, 39,808,400 tris on ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0))) | **PASS** | M5.1 (proxy INFRA-BENCH-3) |
| `P-11` | Viewport hover pick latency (face & edge pickers) | `MUST-MATCH` | `bench` | <= 16 ms | 0.725 ms (median of 5; face med=0.58 ms (p95=1.179 ms); edge med=0.725 ms (p95=1.514 ms)) | **PASS** | INFRA-BENCH-3 |
| `P-12` | Peak WASM linear heap on 500-part assembly | `MUST-MATCH` | `bench` | <= 2.5 GB (4 GB wasm32 cap) | 0.125 GB (500 instances (12 prototypes), peakHeapBytes=134217728, locateMs=5.48) | **PASS** | M5.1 |
| `P-13` | Leaked WASM & JS shape handles after any test/bench suite (#handles & occt.shapeCount) | `MUST-MATCH` | `verify` | 0 | 22.835 ms (4/4 tests) | **PASS** | INFRA-BENCH-1a |
| `P-14` | STEP export (500 parts) & STEP import (50 MB) latency | `MUST-MATCH` | `bench` | <= 20 s export; <= 60 s import | 357.53 ms (exportMs=357.53 (<=20000); importMs=202.36 (<=60000); stepBytes=1032453) | **PASS** | M5.1 |
| `P-15` | Exact B-Rep interference check across 500-part assembly | `MUST-MATCH` | `bench` | <= 10 s | 46.191 ms (medianMs=46.19; p95Ms=52.26; cullRatio=99.990%; candidates=12/124750; distEvals=12; boolEvals=12; clashes=2; tangents=10; peakHeapBytes=134217728 (0.1250 GB <= 2.5 GB); dense482StressMs=2180.83 (candidates=482, clashes=404)) | **PASS** | M5.2 |
| `P-16` | Undo / redo latency with warm cache | `MUST-MATCH` | `bench` | <= 50 ms | 0.658 ms (median of 10; undo med=0.23ms; redo med=1.106ms; p95=1.135ms) | **PASS** | INFRA-BENCH-1b |
| `P-17` | Main-thread long tasks (> 50 ms) during any Worker operation | `BEAT` | `bench` | 0 | 0 count (median of 5; 0 long tasks (>50 ms) across 5 Worker-op cycles) | **PASS** | INFRA-BENCH-3 |
| `P-18` | Initial download size (post-build, static Brotli q=11, Q7): app JS + kernel WASM | `BEAT` | `verify` | <= 0.5 MB JS + <= 5 MB WASM | 5.109 MB (JS 0.489 MB (<=0.5 MB); WASM 4.620 MB (<=5.0 MB)) | **PASS** | INFRA-BENCH-1b |
| `D-01` | Orthographic HLR projection edge positions vs 3D model | `MUST-MATCH` | `verify` | <= 1e-4 mm | 1.01e-7 mm (1/1 tests) | **PASS** | M5.3 |
| `E-01` | Full offline reload & zero-account execution after first load (PWA Service Worker, Q8) | `BEAT` | `verify` | 100% functional offline after reload | 100 pct (5/5 tests) | **PASS** | INFRA-BENCH-3 |
| `E-02` | Identical deterministic outputs (K-08) on Linux, macOS, and Windows Chromium | `BEAT` | `report_only` | K-08 holds on all 3 OSes | 100 pct (3/3 OSes verified (linux, darwin, win32 @ 2709f77) identical [AP214=265356385ffb, AP242=cd89678028b5, SVG=3fc3d44b24b7, DXF=adc79d8f3ea6]) | **PASS** | INFRA-BENCH-3 |
| `E-03` | Save/open round trip, autosave & crash recovery across 50 killed-tab tests (Q5 / G-04) | `MUST-MATCH` | `verify` | 0 data loss in 50 kill tests | 0 count (1/1 tests) | **PASS** | INFRA-PERSIST-1 |
| `E-04` | Document schemaVersion versioning & forward migration (Q5 / G-04) | `MUST-MATCH` | `verify` | All older fixture versions open cleanly | 100 pct (1/1 tests) | **PASS** | INFRA-PERSIST-1 |
| `E-05` | Playwright E2E runs with 0 console, page & WebGL errors | `MUST-MATCH` | `verify` | 0 errors on every slice | 0 count (41/41 tests) | **PASS** | Every slice (baseline M0) |
| `Q-01` | Pure-TS kernel mutation score (StrykerJS; Phase 2 adds adapter) | `MUST-MATCH` | `bench` | Phase 1 pure-TS kernel >= 58% + Phase 2A 5-pkg floors; 0 runtime errors; ratchet upward only | 59.51 pct (kernel=59.51% (21724 mutants), combined=46.00%; pkgs: @sjcad/kernel=59.51%, @sjcad/interchange=43.71%, @sjcad/leather=41.50%, @sjcad/horology=33.27%, @sjcad/assembly=62.53%, @sjcad/cam=29.22%; commit=2709f77; runtimeErrors=0) | **PASS** | HARDEN-1 |
| `Q-02` | Headless domain + @sjcad/app unit line/branch coverage (V8) | `MUST-MATCH` | `verify` | Combined headless >= 87% lines / 76% branches / 95% funcs; @sjcad/app Tier-A >= 93% lines / 86% branches / 88% funcs; ratchet upward only | 89.63 pct (headless lines=89.63% (>=87%), branches=79.57% (>=76%), funcs=95.86% (>=95%); app Tier-A lines=94.05% (>=93%), branches=86.39% (>=86%), funcs=88.74% (>=88%); commit=2709f77) | **PASS** | HARDEN-1 / HARDEN-2 |
| `Q-03` | Fresh-seed property-based invariants (solver + booleans) & permanent regression log | `BEAT` | `verify` | 100% pass on fresh seed every run; 0 unfixed failing seeds | 49.503 ms (17/17 tests) | **PASS** | HARDEN-3 |
| `Q-04` | Workspace ESLint + typescript-eslint static gate | `MUST-MATCH` | `verify` | 0 errors, 0 warnings, 0 baseline overrides; < 15 s runtime | 0 count (0 errors, 0 warnings, 0 baseline overrides, 0 forbidden disables across 500 files in 11.21 s (11211 ms)) | **PASS** | HARDEN-4 |
| `Q-05` | Scripted hands-on visual verification (01..current milestone, zero browser test-hook globals, blank-draw failure-proved) | `MUST-MATCH` | `bench` | 100% steps PASS within maxDiffPixelRatio <= 0.005 / threshold 0.15; 0 unapproved NEW views | 100 pct (83/83 tests; 18/18 scripts, 83/83 PASS, 0 window.__ hooks, maxDiff=0.0908% <= 0.5%, 0 errors, PROVED_FAIL verified (commit=2709f77)) | **PASS** | HANDSON-1a / HANDSON-1b |

## Declared Gaps (7)

| ID | Metric | Gap Reason | Owner Milestone |
| :--- | :--- | :--- | :--- |
| `A-04` | Capacity: 2,000 and 10,000 parts | Browser wasm32 4 GB memory ceiling [A] and incomplete Safari Memory64 support; owner settled 500 parts >= 30 FPS as MUST-MATCH. | M5.1 |
| `A-09` | Rigid-body dynamics (forces, contact, friction, springs) | Outside NORTH-STAR.md mission (kinematic motion + collision verification are covered in M6.3). | — |
| `H-07` | Turning / Swiss-type CAM for watch arbors, pinions & screws (Q4 / G-09) | Excluded from native CAM scope per Q4 / G-09; watch arbors, pinions, and screws use Tier-1 STEP AP242 + setup sheet handoff. | — |
| `X-04` | Semantic PMI / GD&T embedded in STEP AP242 | occt-wasm@5.18.1 does not bind XCAFDoc_DimTolTool; mitigated via companion setup-sheet.json/.md in M3.3. | M3.3 |
| `X-12` | Proprietary formats (Parasolid, SLDPRT, F3D, CATIA, DWG) & legacy IGES | Parasolid, SLDPRT, F3D, CATIA, NX, and DWG are proprietary/licensed formats; IGES is legacy superseded by STEP AP242. | — |
| `C-11` | Physical cut accuracy on a real CNC/laser machine | Machine/spindle/fixturing dependent; verified manually by owner in shop, not CI-testable. | — |
| `D-02` | Full dimensioned 2D drawings (sections, details, title blocks, BOM tables; Q3 / G-08) | Deferred per Q3 / G-08 to keep focus on core 3D/Leather/Horology/CAM verticals; M5.3 ships exact orthographic HLR DXF/SVG (D-01). | — |

## Not Yet Measured (6)

| ID | Metric | Tier | Gate | Status | Owner Milestone |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `A-09` | Rigid-body dynamics (forces, contact, friction, springs) | `DECLARED-GAP` | `report_only` | not yet measured | — |
| `H-07` | Turning / Swiss-type CAM for watch arbors, pinions & screws (Q4 / G-09) | `DECLARED-GAP` | `report_only` | not yet measured | — |
| `X-04` | Semantic PMI / GD&T embedded in STEP AP242 | `DECLARED-GAP` | `report_only` | not yet measured | M3.3 |
| `X-12` | Proprietary formats (Parasolid, SLDPRT, F3D, CATIA, DWG) & legacy IGES | `DECLARED-GAP` | `report_only` | not yet measured | — |
| `C-11` | Physical cut accuracy on a real CNC/laser machine | `DECLARED-GAP` | `report_only` | not yet measured | — |
| `D-02` | Full dimensioned 2D drawings (sections, details, title blocks, BOM tables; Q3 / G-08) | `DECLARED-GAP` | `report_only` | not yet measured | — |
