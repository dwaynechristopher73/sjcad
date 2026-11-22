# SJ Cad — Immutable North Star Charter

> **Drift Guard:** Every Researcher, Planner, Builder, and Verifier session must read this file first. No milestone, refactor, or shortcut may violate the vision, precision invariants, or domain requirements locked here without an explicit user-approved ADR amendment.

## 1. Product Mission
Build **SJ Cad**: a local-first, browser-based parametric 3D CAD/CAM platform matching the modeling power and precision of SolidWorks and Fusion 360, running entirely client-side with zero required cloud account, engineered specifically to design and manufacture real physical products across three demanding verticals:

1. **Leather Product Design (Rhino-Style Surfacing + Leathercraft Addons)**
   - NURBS/freeform surfacing, developable and double-curved 3D-to-2D surface unrolling/flattening (`UnrollSrf` / `Squish` semantics) with strain/distortion reporting.
   - Parametric leathercraft features: stitch lines (configurable pricking-iron pitch, hole shape/slant, edge margin, corner redistribution), seam allowances, gusset builders, skiving/edge-fold zones, hardware placement (rivets, buckles, snaps), and 2D hide/sheet pattern nesting.
2. **Mechanical Watch & Perpetual Movement Design (Horology)**
   - Micron-precision 2D/3D parametric geometry supporting watch-scale modules down to `0.05 mm` and tolerances down to `1 µm (0.001 mm)`.
   - Parametric horology generators: NIHS-20-02 epicycloidal watch gears, involute gears, pinions, mainspring barrels, escapement layouts, mainplates, bridges, jewel bearing press-fit pockets, and screw/steady-pin patterns.
   - Tolerance-stack analysis, gear-ratio verification, multi-body kinematic motion simulation, and real-time collision/clearance verification.
3. **Industrial Machinery Design**
   - Parametric multi-body parts, hierarchical assemblies, 3D mates/joints/DOFs, bolted/keyed/bearing subassemblies, structural frames, sheet-metal bends/flat patterns, BOM generation, interference detection, and technical 2D projections.

## 2. Canonical Geometry & Precision Architecture
- **Canonical Kernel Units:** Right-handed Z-up (`+X` Right, `+Y` Back, `+Z` Up) in **IEEE-754 double-precision millimeters (`mm`)** across `packages/kernel` and `packages/app`.
- **Configurable Domain Precision Profiles** (applied at document/feature evaluation without rewriting canonical mm storage):
  | Profile | B-Rep Modeling Tolerance | 2D/3D Solver Tolerance | Primary Use Case |
  | :--- | :--- | :--- | :--- |
  | `horology` | `1e-4 mm` (`0.1 µm` kernel / `1 µm` manufacturing) | `1e-6 mm` | Mechanical watch movements, gears, escapements, jewel seats |
  | `machining` | `1e-3 mm` (`1 µm` kernel / `10 µm` manufacturing) | `1e-5 mm` | Industrial machinery, fixtures, multi-axis CNC parts |
  | `leather` | `5e-2 mm` (`0.05 mm`) | `1e-4 mm` | 3D leather goods, unrolled 2D patterns, stitch & cut lines |
- **UI Unit Switching:** Viewports, PropertyManagers, dimensions, and exports support `mm`, `µm`, and `in` presentation while keeping canonical kernel math strictly in `mm`.

## 3. Two-Tier Manufacturing & Machine Handoff Pipeline
SJ Cad must produce spotless, shop-ready manufacturing files for real physical equipment:
- **Tier 1 — Universal Production Interchange (Early Milestones):**
  - **SVG (1:1 true scale):** Color/layer-coded operations (`cut`, `score`, `engrave`, `stitch`, `pen`, `knife`, `crease`, `construction`), kerf compensation, closed-path integrity, and explicit real-world `mm` viewBox dimensions for LightBurn, RDWorks, Inkscape, and plotters.
  - **DXF (AC1015 / R2000+ & R12 compatibility modes):** True arcs/circles/polylines/splines (configurable spline-to-biarc/polyline tolerance), named operation layers, kerf offset option, and knife/pen plotter compatibility (plus HPGL/PLT export where targeted).
  - **STEP (ISO-10303-21 AP214 & AP242):** Exact B-Rep solids, multi-body compounds, assembly hierarchy, named bodies, and companion machine-readable manufacturing setup sheets (WCS/datums, stock bounds, critical tolerances, material/tool notes) for Fusion 360, Mastercam, FreeCAD, Vectric, and SolidCAM.
- **Tier 2 — Native In-Browser Multi-Axis CAM & Post-Processors (Later Milestones):**
  - Native 2.5D, 3-axis, 4-axis indexed, and 5-axis simultaneous toolpath generation with volumetric stock & collision simulation.
  - Configurable post-processors targeting **GRBL**, **LinuxCNC**, **Mach3/4**, **Haas**, **Fanuc**, **Siemens**, **Heidenhain**, and laser/plotter controllers (**LightBurn/Ruida**, **HPGL/PLT**).

## 4. Non-Negotiable Engineering Invariants
1. **Strict Headless Kernel Separation:** `packages/kernel` contains 100% of geometry, sketching, constraint solving, unrolling, assembly math, CAM math, and interchange exporters with **zero DOM, Browser Window, or Three.js imports**.
2. **Off-Thread Web Worker Execution:** All heavy B-Rep, solver, unrolling, boolean, and CAM computations run off the main UI thread with zero-copy `Transferable` geometry buffers and leak-free WASM handle management (`getActiveShapeCount() === 0` after teardown).
3. **Deterministic Command & History Pipeline:** Every document, sketch, feature, assembly, and CAM mutation flows through serializable commands with deterministic multi-step undo/redo and parameter-signature caching.
4. **Zero-Regression Quality Gate:** Every slice must pass TypeScript strict typecheck, Vitest unit/golden-file tests, Vite production build, Playwright E2E tests (0 console/page/WebGL errors), and GitHub Actions CI. Tolerances are never weakened and tests are never skipped.
5. **Zero-Compaction Autonomous Execution:** Sessions are bounded to single vertical slices targeting 40–65% context with a **hard handoff ceiling at 70% context** — never compacting away engineering state. All state lives durably in Git (`NORTH-STAR.md`, `MASTER-ROADMAP.md`, `CURRENT-STATE.md`, ADRs, `docs/research/`, `docs/handoffs/sessions/`, and `docs/prompts/`).
