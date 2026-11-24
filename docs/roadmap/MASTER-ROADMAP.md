# SJ Cad — Master Roadmap

> Aligned strictly with [NORTH-STAR.md](../architecture/NORTH-STAR.md) and [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md). Every milestone decomposes into vertical slices sized for a single bounded Gemini coding session (40–65% context, 70% hard handoff ceiling), and every slice from `INFRA-BENCH-1a` onward carries explicit ADR `011` metric exit gates (`E-05` & `P-13` apply to every slice).

## Completed Foundations & Research
- **Milestone 0 (`f8b2ef0`):** Monorepo (`packages/kernel`, `packages/app`), `occt-wasm` headless adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright verification harness (ADRs `001`, `002`).
- **Milestone 1 (`4318b88`):** Fusion 360 + SolidWorks hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, multi-primitive feature tree (`Box`, `Cylinder`, `Sphere`), PropertyManager draft/preview/commit, deterministic undo/redo, single/compound STEP export (ADR `003`).
- **Autonomous Workflow Charter (`0e6f76a`, ADR `004`):** Immutable `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction 40–65% / 70% hard handoff ceiling, GitHub Actions CI (`.github/workflows/ci.yml`).
- **Phase 0 — Upfront Cross-Domain Research Sprint (`c29ad7f`, merged into `main`):**
  - `R1` (`docs/research/R1-sketch-solver-and-brep.md`) -> ADR `005` (`005-sketch-solver.md`)
  - `R2` (`docs/research/R2-leathercraft-and-surfacing.md`) -> ADR `006` (`006-surfacing-and-leathercraft.md`)
  - `R3` (`docs/research/R3-horology-and-assemblies.md`) -> ADR `007` (`007-horology-and-assemblies.md`)
  - `R4` (`docs/research/R4-manufacturing-and-cam.md`) -> ADR `008` (`008-manufacturing-and-cam.md`)
- **Infrastructure Slice — Live Visual QA, Watchable Playwright & GitHub CI (`1315abe` / `c7ef2aa`, ADR `009`) — COMPLETED:**
  - Opt-in headed/slowMo Playwright (`SJCAD_PW_HEADED`, `SJCAD_PW_SLOWMO`, Wayland-safe `--ozone-platform-hint=auto`) + `test:e2e:watch` / `test:e2e:ui` scripts; headless `npm run verify` unchanged.
  - `workflow_dispatch:` added to `.github/workflows/ci.yml`; 3-layer QA gate embedded in `.agents/agents/verifier.md`, `03-builder-session-template.md`, `SESSION-REPORT-TEMPLATE.md`, and `docs/handoffs/LIVE-TESTING-GUIDE.md`.
- **Research Deep Dive `R5` (`d86ddf6`, `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`) -> ADR `010` (`010-sketcher-ui-and-m3-topology.md`) — COMPLETED & LOCKED:**
  - Verified `occt.meshShape` `faceGroups`, `M2.3a`/`M2.3b` Sketcher SVG overlay + orthographic normal-to-sketch camera + latest-wins 60 FPS Worker drag protocol, `M3.1` `occt-wasm@5.18.1` `EvolutionData.*Indexed` persistent naming & solid modeling safety rules, and `M3.2` `clipper2-ts` (`1e6` centroid-shifted scaling & `94.9 mm` cross-product overflow guard).
- **Research Deep Dive `R6` (PR #7 `94209cb`, `docs/research/R6-competitive-benchmarks-and-parity-targets.md`) -> Audit (`docs/benchmarks/R6-AUDIT.md`) -> ADR `011` (`011-competitive-benchmarks-and-parity-gates.md`) — COMPLETED & LOCKED:**
  - Audited all 107 competitive metrics and 11 roadmap gaps (plus audit-discovered `G-12`) against merged `main` (`94209cb`), applied ratchet tightenings (`K-02`, `S-01`), and locked the 107-metric Parity/Lead registry (`75 MUST-MATCH`, `24 BEAT`, `8 DECLARED-GAP`), `Q1` horology `<= 1e-5 mm` test gate, `INFRA-BENCH-1a`/`1b`/`2`/`3`, `INFRA-PERSIST-1`, and `M3.4a`–`M3.4c`.

---

## Milestone 2 — 2D Parametric Sketcher, Constraint Solver & Profile Extrusion (100% Complete on `main`)
1. **M2.1 — Precision Profiles & Headless Sketch/Solver Core (`packages/kernel`) — COMPLETED (`be858e8` / `d0137e3`).**
2. **M2.2 — Closed Profile Detection & Extrude / Revolve Features (`packages/kernel`) — COMPLETED (`0163672`, Merged PR #1 `4087943`, CI `45142687537`).**
3. **M2.3a — Interactive 2D Sketcher Workbench UI (`packages/app`) — COMPLETED (`7fadf26`, Merged PR #2 `eb76dd5`, CI `45153517868`).**
4. **M2.3b — Inline Dimension Editing, Extrude/Revolve PropertyManagers, 3D Sketch Wireframes & Golden E2E (`packages/app`) — COMPLETED (`9492599`, Merged PR #3 `35cb4b1`, CI `45206444974`).**

---

## Milestone 3 — Solid Modeling Suite, Competitive Parity Infrastructure & Tier-1 Interchange
1. **M3.1 — Core Parametric 3D Features & Persistent Topology (ADR `010` §5):**
   - **M3.1a — Persistent Topological Naming, Compound Unwrapping & Solid Dressing (`Fillet`, `Chamfer`, `Shell`, `Boolean`) — COMPLETED (`f3f7db1`, Merged PR #4 `4e27da0`, CI `45258264881`).**
   - **M3.1b — Datum Planes/Axes, Patterns, Mirror, Loft & Sweep — COMPLETED (`85b05b6`, Merged PR #5 `fd724f5`, CI `45277956136`).**
   - **M3.1c-1 — 3D Edge/Face Topology Picking & Solid Dressing Workbench UI (`Fillet`, `Chamfer`, `Shell`, `Boolean`) — COMPLETED (`499e713`, Merged PR #6 `ac037be`, CI [`45292118310`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45292118310) `2m16s`, Layer 2 PASS, `@verifier` PASS):**
     - Opt-in read-only `EdgeDescriptor.samplePoints`, `shellShape` silent-noop rejection (`INVALID_SOLID_OPERATION`), Worker `INSPECT_EDGES`/`INSPECT_FACES` & structured `CadWorkerError`, modular 3D edge/multi-face `TopologyPickerController`, `SOLID → MODIFY` ribbon & full create/edit PropertyManagers, narrow-width ribbon scroll polish, and golden `solid-dressing.spec.ts`.
   - **INFRA-BENCH-1a — Competitive Benchmark Harness Core, `BRepKernel` Port Extensions & Group K Gates (`kernel-only`, ADR `011`) — ACTIVE NEXT (`feat/infra-bench-1a-harness-and-group-k`):**
     - Headless 107-metric registry (`metric-registry.ts`), `BenchmarkReport` & `HostFingerprint` schema, real-run `SCORECARD.md` generator (`not yet measured` honest accounting), `npm run bench` script, `vitest bench` verification, `BRepKernel` extensions (`createCone`, `createTorus`, `getCenterOfMass`, `getInertia`, `importStep`, `toBREP()` `getShapeMaxTolerances`, canonical deterministic `exportStep`, `P-13` native `occt.shapeCount` arena leak hardening).
     - **Exit Gates:** `K-01`, `K-02`, `K-03`, `K-04`, `K-05`, `K-06`, `K-08` (STEP), `K-09`, `K-10`, `K-11`, `P-13`.
   - **INFRA-BENCH-1b — Groups S, F, P Benchmarks & Post-Build Bundle Size Gate (`kernel-only` + root `package.json` post-build check, ADR `011`) — QUEUED NEXT:**
     - Sketch/feature accuracy & determinism corpora (`S-01` 3-profile tag, `S-04` 30 seeded faults, `S-08` 100 profiles, `F-06` 100 naming edits, `F-07` 1,000 undo/redo sequences, `F-08` incremental vs clean rebuild), timed `npm run bench` 5-run median benchmarks (`S-05`, `P-02` Node, `P-03`–`P-08`, `P-16`), and post-`build` Brotli `q=11` `P-18` gate (`<= 0.5 MB` JS + `<= 5 MB` WASM) in `npm run verify`.
     - **Exit Gates:** `S-01`, `S-04`, `S-05`, `S-08`, `F-06`, `F-07`, `F-08`, `P-02` (Node), `P-03`, `P-04`, `P-05`, `P-06`, `P-07`, `P-08`, `P-16`, `P-18`.
   - **INFRA-PERSIST-1 — Document Persistence, Autosave, Crash Recovery, Schema Versioning & Timeline Suppress/Rollback (`UI-touching`, `G-04` + `G-12` part 1, Owner Q5/Q8) — QUEUED:**
     - `DocumentState.schemaVersion` + deterministic JSON `serialize`/`deserialize` & forward-migration registry (`packages/kernel`), file Save/Open (`.sjcad.json`), IndexedDB/localStorage autosave & killed-tab crash recovery, plus `SUPPRESS_FEATURE` command and interactive timeline rollback bar (`timeline.ts`).
     - **Exit Gates:** `E-03`, `E-04`, `E-05`, `P-13`.
   - **M3.1c-2 — 3D Datum Visualization & Patterns / Mirror / Loft / Sweep Workbench UI (`UI-touching`) — QUEUED:**
     - 3D translucent `DatumPlane` & `DatumAxis` renderer (`datum-renderer.ts`) wired into Sketch Plane Pick Mode (`Sketch on DatumPlane`) & `Revolve` axis selection (`DatumAxis`), `SOLID → CONSTRUCT / PATTERN / SWEEP & LOFT` ribbon groups, create/edit PropertyManagers for `DatumPlane`, `DatumAxis`, `Mirror`, `LinearPattern`, `CircularPattern`, `Loft`, and `Sweep` (reusing `M3.1c-1`'s picker), golden E2E (`datums-patterns-loft-sweep.spec.ts`), and mandatory ADR `009` Layer 2 live visual QA.
     - **Exit Gates:** `K-11`, `E-05`, `P-13`, `P-18`.
   - **INFRA-BENCH-2 — External Corpus Downloaders & Robustness/PDQ Torture Suites (`kernel-only`, ADR `011`) — QUEUED:**
     - Out-of-git pinned-ID corpus fetcher with license hygiene checks (Fusion 360 Gallery test split, NIST CTC/FTC/STC, ABC 1,000-model sample), profile-scaled PDQ checker (`X-13`), and full fillet/boolean/shell torture suites.
     - **Exit Gates:** `S-07`, `F-02`, `F-03`, `F-04`, `F-05`, `X-03`, `X-05`, `X-13`.
   - **INFRA-BENCH-3 — Lightweight PWA Offline Service Worker & Desktop Viewport/Worker Perf Suite (`UI-touching`, ADR `011` + Owner Q8) — QUEUED:**
     - Lightweight `manifest.json` + precaching Service Worker for true offline reload (`E-01`), Playwright desktop FPS/latency/long-task harness (`P-01`, `P-02` Worker, `P-09`, `P-10`/`A-03` synthetic 500-mesh proxy, `P-11`, `P-17`), and cross-OS Chromium determinism report (`E-02`).
     - **Exit Gates:** `P-01`, `P-02` (Worker), `P-09`, `P-10` (proxy), `A-03` (proxy), `P-11`, `P-17`, `E-01`, `E-02`.
2. **M3.2 — Tier-1 Production SVG & DXF Exporters + DXF Sketch Import (`packages/kernel`, ADR `008`, ADR `010` §6, `G-06`):**
   - `Polygon2DKernel` (`clipper2-ts` `BSL-1.0` with centroid-shifted `1e6` scaling + 15-min install spike), 1:1 true-scale SVG and R12/R2000 DXF exporters with named operation layers (`cut`, `score`, `engrave`, `stitch`, `pen`, `knife`, `construction`), exact kerf compensation, closed-contour winding verification, LightBurn/RDWorks/plotter validation tests, and DXF-to-sketch importer (`G-06`).
   - **Exit Gates:** `K-08` (SVG/DXF), `X-06`, `X-07`, `X-08`, `X-11` (DXF).
3. **M3.3 — Enhanced XCAF STEP AP214/AP242 Export, CAx-IF Properties, STL/3MF & Editable STEP Import (`packages/kernel`, ADR `008`, `G-05`, Owner Q8):**
   - Named solids, multi-body assemblies, unit metadata, companion manufacturing setup sheet JSON/Markdown (`X-04`), TypeScript STEP AP242 CAx-IF geometric validation property post-processor (`X-02`), STL & 3MF watertight export (`X-10`), editable STEP body import (`X-11`), and round-trip idempotence tests.
   - **Exit Gates:** `X-01`, `X-02`, `X-04` (setup sheet), `X-09`, `X-10`, `X-11` (STEP).
4. **M3.4 — Competitive Core CAD Parity Suite (Owner Q2 & Q8, before `M4`):**
   - **M3.4a — Advanced Sketch Entities, Modify Tools & Constraints (`G-01`):** Ellipse, slot, polygon, sketch offset, trim, extend, mirror, sketch pattern, sketch fillet, project/convert model edges, sketch text (for laser/engraving), plus `symmetric` and `collinear` constraints.
     - **Exit Gates:** `S-02` (`symmetric`, `collinear`), `S-03` (all non-spline tools/entities).
   - **M3.4b — User Parameters, Equations & Timeline Feature Reorder (`G-02`, `G-12` part 2):** Global variables, expression evaluator with cyclic-reference diagnostics driving sketch/feature dimensions, and dependency-safe timeline feature reorder.
     - **Exit Gates:** `F-09`.
   - **M3.4c — Hole/Thread Wizard, Draft, Rib, Advanced Extents & Guide Curves (`G-03`):** Hole wizard (simple/counterbore/countersink + cosmetic/modeled threads), draft, rib, extrude `up-to-face`/`up-to-next`/`offset-from-face`/`taper`/`thin`, split/scale/move-copy body, and loft/sweep guide curves (`SweepMode.Auxiliary`) & twist.
     - **Exit Gates:** `F-01`, `F-10`.

---

## Milestone 4 — Leathercraft & Rhino-Style Surfacing Workbench
1. **M4.1 — NURBS & Freeform Surfacing Core:** Sketch splines (fit-point & control-point) + `G2` curvature constraint, ruled/lofted/swept/boundary/fill/network surfaces, surface offset, trim/untrim/extend/knit/thicken, and all 5 surface analysis tools (zebra, curvature map, comb, draft, deviation). Review `S-06` (`planegcs` sparse adapter).
   - **Exit Gates:** `S-02` (`G2`), `S-03` (splines), `U-01`, `U-02`.
2. **M4.2 — 3D-to-2D Unrolling & Flattening Engine:** Exact developable unrolling (`UnrollSrf`), double-curved surface flattening (`Squish` class) with 5 material presets (ADR `006`), distortion/strain heatmaps, edge-length error verification (`<= 0.05 mm`), and `SquishBack` curve round-trip.
   - **Exit Gates:** `U-03`, `U-04`, `U-05`, `U-06`.
3. **M4.3 — Parametric Leathercraft Addon Tools:** Stitch-line generator (configurable pricking-iron pitch `2.7–5.0 mm`, French/diamond/round holes, corner anchoring), parametric seam allowances, gusset builder, skiving zone markers, hardware hole libraries, and seeded 2D hide/sheet pattern nesting with defect zones & grain lock.
   - **Exit Gates:** `L-01`, `L-02`, `L-03`, `L-04`, `L-05`.
4. **M4.4 — Laser & Knife/Pen Plotter Production Handoff:** Layer-mapped SVG/DXF/HPGL/PLT (`40 plu/mm`) profiles with drag-knife & tangential-knife swivel kinematics tested against LightBurn and plotter geometry invariants.
   - **Exit Gates:** `X-14`, `C-10`.

---

## Milestone 5 — Multi-Body Assemblies, Industrial Machinery & CNC Handoff
1. **M5.1 — Assembly Document, `THREE.InstancedMesh` Viewport & Instance Graph:** Reusable subassemblies, part instances with rigid transforms (`located()`), `THREE.InstancedMesh` rendering for 500-part assemblies, BOM extraction, parallel-axis mass/CoM/inertia rollups, and XCAF STEP AP242 hierarchy round-trip.
   - **Exit Gates:** `A-03`, `A-04` (`DECLARED-GAP` report), `A-06`, `A-07`, `P-10`, `P-12`, `P-14`.
2. **M5.2 — 3D Mates, Joints & Exact B-Rep Interference Detection (incl. `G-07`):** Core 11 mates (`coincident`, `concentric`, `distance`, `angle`, `parallel`, `perpendicular`, `revolute`, `slider`, `cylindrical`, `gear_ratio`, `cam_follower`) + `G-07` (`tangent`, `rigid`/`lock`, `planar`, `ball`, `pin-slot`, `limits`, `rack-pinion`, `screw`) via `SE(3)` Lie-algebra solver (`<= 1e-6 mm` / `1e-6 rad`) and exact arena-scoped B-Rep clearance/interference checker.
   - **Exit Gates:** `A-01`, `A-02`, `A-05`, `P-15`.
3. **M5.3 — Industrial Machinery Toolkits, Sheet Metal & Tier-1 CNC Handoff:** Fastener/bearing/profile libraries, sheet-metal flanges/hems/bend-allowance/K-factor flat patterns, exact orthographic HLR 2D projections (DXF/SVG), and AP242 STEP + WCS/datum/stock setup package export for external multi-axis CAM.
   - **Exit Gates:** `U-07`, `D-01` (`D-02` `DECLARED-GAP`).

---

## Milestone 6 — Horology & Mechanical Watch Movement Workbench
1. **M6.1 — Parametric Horological Gear & Escapement Kernels:** NIHS-20-02 epicycloidal watch wheels & pinions (after licensed table spike), ISO 53 / DIN 867 involute gear trains (`m = 0.05–10 mm`), center-distance/depthing calculators, barrel/arbor/bridge/mainplate generators, mixed-scale document support, and `< 0.020 mm` VDA 4955 export warning report.
   - **Exit Gates:** `K-07`, `H-01`, `H-02`, `H-03`, `H-06`.
2. **M6.2 — Jewel Bearings, Tolerances & Stack-Up Engine:** Press-fit/endshake/sideshake tolerance annotations, worst-case/RSS/`Cp`/`Cpk` tolerance-stack analyzer, normative ISO 286 limits/fits (`H7`, `g6`, `f7`, `p6`), and micro-fastener/steady-pin patterns.
   - **Exit Gates:** `H-04`, `H-05`.
3. **M6.3 — Movement Kinematics & Gear-Train Verification:** Driven gear-train kinematic simulation, perpetual calendar cam/lever lift verification, and micron-level collision/clearance sweeps across full motion cycles.
   - **Exit Gates:** `A-08`.

---

## Milestone 7 — Tier-2 Native In-Browser Multi-Axis CAM & Post-Processors
1. **M7.1 — Tool Library, Stock, WCS & 2.5D/3-Axis Toolpaths (incl. `G-10`):** Contour, pocket, adaptive clearing (engagement-bounded), drilling/tapping/boring/thread-milling, parallel/waterline/scallop/pencil/rest finishing, laser/knife offset paths, and Z-Map stock gouge simulation in Web Workers.
   - **Exit Gates:** `C-01` (2.5D/3-axis), `C-02`, `C-03`, `C-05`, `C-06`, `C-09`, `C-10`.
2. **M7.2 — 4-Axis Indexed & 5-Axis Simultaneous CAM Core:** Rotary `3+1` / `3+2` indexing, swarf & multi-axis simultaneous surfacing, tool-axis tilt/avoidance, Tri-Dexel + BVH holder/fixture collision simulation, and virtual cut validation of NAS 979 cone frustum & ISO 10791-7 Annex A S-piece.
   - **Exit Gates:** `C-01` (4/5-axis), `C-04`, `C-08`.
3. **M7.3 — Modular Post-Processor Engine & Machine Verification:** Deterministic G-code & machine-code generation across 8 controller dialects (GRBL, LinuxCNC, Mach3/4, Haas NGC, Fanuc, Siemens Sinumerik, Heidenhain TNC, HPGL/PLT) with golden files and forward-kinematic back-plot verification.
   - **Exit Gates:** `C-07`.

---

## Roadmap Gap Mapping (`G-01`–`G-12`, Locked per ADR `011` & Owner Q2–Q8)

| Gap | Capability | Disposition & Target Slot | Metric IDs |
| :--- | :--- | :--- | :--- |
| `G-01` | Sketch ellipse, slot, polygon, spline, offset, trim, mirror, project, text, symmetric/collinear/G2 | `MUST-MATCH` -> **`M3.4a`** (splines & G2 in **`M4.1`**) | `S-02`, `S-03` |
| `G-02` | User parameters, global variables & equations | `MUST-MATCH` -> **`M3.4b`** | `F-09` |
| `G-03` | Hole/thread, draft, rib, advanced extrude extents, split/scale/move-copy, guide curves & twist | `MUST-MATCH` -> **`M3.4c`** | `F-01`, `F-10` |
| `G-04` | Document save/open, autosave, crash recovery, `schemaVersion` & migration | `MUST-MATCH` -> **`INFRA-PERSIST-1`** (immediately after `INFRA-BENCH-1b`) | `E-03`, `E-04` |
| `G-05` | STL / 3MF export & editable STEP body import | `MUST-MATCH` -> **`M3.3`** (`importStep` port wrapped early in `INFRA-BENCH-1a`) | `X-10`, `X-11` |
| `G-06` | DXF import into 2D sketch | `MUST-MATCH` -> **`M3.2`** | `X-11` |
| `G-07` | Extra assembly mates (tangent, rigid, planar, ball, slot, limits, rack-pinion, screw) | `MUST-MATCH` -> **`M5.2`** | `A-01` |
| `G-08` | Full dimensioned 2D drawings (sections, details, title blocks, BOM tables) | **`DECLARED-GAP`** (Owner Q3; `M5.3` ships HLR DXF/SVG `D-01`) | `D-02` |
| `G-09` | Turning / Swiss-type CAM for watch arbors, pinions & screws | **`DECLARED-GAP`** (Owner Q4; Tier-1 STEP AP242 + setup sheet handoff) | `H-07` |
| `G-10` | Rest machining, pencil finishing & thread milling | `MUST-MATCH` -> **`M7.1`** | `C-01` |
| `G-11` | Exploded views, configurations/design tables, 3D sketch, direct face edit | **`DECLARED-GAP`** (Owner Q6; reviewed at every milestone close) | — |
| `G-12` | Timeline feature suppress, interactive rollback bar & feature reorder (audit discovery) | `MUST-MATCH` -> **`INFRA-PERSIST-1`** (suppress + rollback) & **`M3.4b`** (reorder) | `F-01` |
