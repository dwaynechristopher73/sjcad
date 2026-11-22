# SJ Cad — Master Roadmap

> Aligned strictly with [NORTH-STAR.md](../architecture/NORTH-STAR.md). Every milestone decomposes into vertical slices sized for a single bounded Gemini coding session (40–65% context, 70% hard handoff ceiling).

## Completed Foundations
- **Milestone 0 (`f8b2ef0`):** Monorepo (`packages/kernel`, `packages/app`), `occt-wasm` headless adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright verification harness.
- **Milestone 1 (`4318b88`):** Fusion 360 + SolidWorks hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, multi-primitive feature tree (`Box`, `Cylinder`, `Sphere`), PropertyManager draft/preview/commit, deterministic undo/redo, single/compound STEP export.

---

## Phase 0 — Upfront Cross-Domain Research Sprint (ACTIVE NEXT)
Before writing Milestone 2 code, `@researcher` executes four deep-dive technical specifications so kernel precision profiles, constraint solving, NURBS/unrolling, assembly graphs, and machine interchange formats never require a rewrite.

- **R1 — 2D Constraint Solver & Sketch-to-BRep Architecture** -> `docs/research/R1-sketch-solver-and-brep.md`
  - Evaluate `solvespace` WASM vs. custom TypeScript Dogleg/Levenberg-Marquardt solver for `1e-6 mm` horology accuracy, DOF diagnostics, over/under-constrained feedback, closed-loop detection, and OCCT Wire/Face/Extrude/Revolve construction.
  - Produces ADR `docs/decisions/005-sketch-solver.md`.
- **R2 — Rhino-Style Surfacing, Unrolling/Flattening & Leathercraft Architecture** -> `docs/research/R2-leathercraft-and-surfacing.md`
  - Evaluate OCCT NURBS/Loft/Sweep/Ruled surfaces + developable unrolling & double-curved mesh/NURBS flattening (LSCM/ARAP/ABF++ strain maps) + stitch-line pitch math, seam allowances, gusset topology, and 2D polygon nesting.
  - Produces ADR `docs/decisions/006-surfacing-and-leathercraft.md`.
- **R3 — Horology Precision, Gear Math & Industrial Assembly Architecture** -> `docs/research/R3-horology-and-assemblies.md`
  - Specify NIHS-20-02 epicycloidal watch gear & involute gear exact B-Rep profile generation, precision profile plumbing (`horology` / `machining` / `leather`), hierarchical assembly/instance/mate graph, 3D kinematic solver, and tolerance-stack model.
  - Produces ADR `docs/decisions/007-horology-and-assemblies.md`.
- **R4 — Manufacturing Interchange (Laser, Plotter, STEP) & Multi-Axis CAM Architecture** -> `docs/research/R4-manufacturing-and-cam.md`
  - Specify exact machine handoff requirements for LightBurn/RDWorks (layered kerf SVG/DXF), knife/pen plotters (DXF/SVG/HPGL/PLT), STEP AP214/AP242 + machining setup sheets (Fusion/Mastercam/FreeCAD/Vectric/SolidCAM), and Tier-2 browser 2.5D–5-axis CAM kernel & post-processor architecture (GRBL, LinuxCNC, Mach3/4, Haas, Fanuc, Siemens, Heidenhain, Ruida).
  - Produces ADR `docs/decisions/008-manufacturing-and-cam.md`.

---

## Milestone 2 — 2D Parametric Sketcher, Constraint Solver & Profile Extrusion
1. **M2.1 — Precision Profiles & Headless Sketch/Solver Core (`packages/kernel`)**
   - Document `PrecisionProfile` (`horology`, `machining`, `leather`) + UI display unit conversion (`mm`, `µm`, `in`).
   - Sketch entity model (Point, Line, Circle, Arc, Rectangle, Construction flag) + Geometric & Dimensional Constraints (Coincident, Horizontal, Vertical, Parallel, Perpendicular, Tangent, Equal, Concentric, Midpoint, Distance, Radius/Diameter, Angle).
   - Headless solver with DOF count, fully/under/over-constrained status, and `1e-6 mm` convergence verified in Vitest.
2. **M2.2 — Closed Profile Detection & Extrude / Revolve Features (`packages/kernel`)**
   - Automatic closed-loop & inner-hole profile detection from solved 2D sketches.
   - OCCT Wire -> Face -> `Extrude` (New/Join/Cut/Intersect, Blind/Symmetric/Through) and `Revolve` features integrated into `DocumentSession` with deterministic undo/redo and zero handle leaks.
3. **M2.3 — Interactive 2D Sketcher Workbench UI (`packages/app`)**
   - Activate `SKETCH` ribbon tab, plane selection (Origin planes + planar B-Rep faces), orthographic normal-to-sketch camera snap, live grid/snapping, interactive drawing tools, constraint glyphs, inline dimension editing, DOF status indicator, and Extrude/Revolve PropertyManagers.
   - Golden Vitest + Playwright E2E verifying sketch -> constrain -> extrude -> edit dimension -> undo/redo -> STEP export.

## Milestone 3 — Solid Modeling Suite & Tier-1 Production Interchange (SVG / DXF / STEP)
1. **M3.1 — Core Parametric 3D Features:** Fillet, Chamfer, Shell, Boolean (Union/Subtract/Intersect), Linear & Circular Pattern, Mirror, Datum Planes/Axes, Loft, and Sweep.
2. **M3.2 — Tier-1 Production SVG & DXF Exporters (`packages/kernel`):**
   - 1:1 true-scale SVG and R12/R2000 DXF exporters with named operation layers (`cut`, `score`, `engrave`, `stitch`, `pen`, `knife`, `construction`), exact kerf compensation, closed-contour winding verification, and LightBurn/RDWorks/plotter validation tests.
3. **M3.3 — Enhanced STEP AP214/AP242 Export + Golden File Test Harness:**
   - Named solids, multi-body assemblies, unit metadata, manufacturing setup sheet JSON/Markdown export, and round-trip STEP re-import geometric verification in Vitest.

## Milestone 4 — Leathercraft & Rhino-Style Surfacing Workbench
1. **M4.1 — NURBS & Freeform Surfacing Core:** Spline curves (BSpline/Bezier), ruled/lofted/swept/network surfaces, surface offset, trimming, and curvature/zebra inspection shaders.
2. **M4.2 — 3D-to-2D Unrolling & Flattening Engine:** Exact developable unrolling (`UnrollSrf`) + double-curved surface flattening with distortion/strain heatmaps and edge-length error verification (`<= 0.05 mm`).
3. **M4.3 — Parametric Leathercraft Addon Tools:** Stitch-line generator (configurable pricking-iron pitch `2.7–5.0 mm`, French/diamond/round holes, corner compensation), parametric seam allowances, gusset builder, skiving zone markers, hardware hole libraries, and 2D pattern nesting onto hide/sheet bounds.
4. **M4.4 — Laser & Knife/Pen Plotter Production Handoff:** Layer-mapped SVG/DXF/HPGL/PLT profiles tested against LightBurn and plotter geometry invariants.

## Milestone 5 — Multi-Body Assemblies, Industrial Machinery & CNC Handoff
1. **M5.1 — Assembly Document & Instance Graph:** Reusable subassemblies, part instances with rigid transforms, BOM extraction, and mass/center-of-mass/inertia inspection.
2. **M5.2 — 3D Mates, Joints & Interference Detection:** Coincident, Concentric, Distance, Angle, Revolute, Slider, Cylindrical, and Gear mates with 3D kinematic solver and exact B-Rep clearance/interference checker.
3. **M5.3 — Industrial Machinery Toolkits & Tier-1 CNC Handoff:** Fastener/bearing/profile libraries, sheet-metal bend/K-factor flat patterns, 2D orthographic drawings (DXF/SVG), and AP242 STEP + WCS/datum/stock setup package export for external multi-axis CAM.

## Milestone 6 — Horology & Mechanical Watch Movement Workbench
1. **M6.1 — Parametric Horological Gear & Escapement Kernels:** NIHS-20-02 epicycloidal watch wheels & pinions, involute gear trains, center-distance/depthing calculators, barrel/arbor/bridge/mainplate generators verified to `1e-4 mm` geometry tolerance.
2. **M6.2 — Jewel Bearings, Tolerances & Stack-Up Engine:** Press-fit/endshake/sideshake tolerance annotations, worst-case & RSS tolerance-stack analyzer, and micro-fastener/steady-pin patterns.
3. **M6.3 — Movement Kinematics & Gear-Train Verification:** Driven gear-train kinematic simulation, perpetual calendar cam/lever timing verification, and micron-level collision/clearance sweeps across full motion cycles.

## Milestone 7 — Tier-2 Native In-Browser Multi-Axis CAM & Post-Processors
1. **M7.1 — Tool Library, Stock, WCS & 2.5D/3-Axis Toolpaths:** Contour, pocket, adaptive clearing, drilling/tapping, parallel/scallop finishing, and laser/knife offset paths in Web Workers.
2. **M7.2 — 4-Axis Indexed & 5-Axis Simultaneous CAM Core:** Rotary indexing, swarf/multi-axis surface machining, tool-axis tilt/avoidance, and volumetric stock + fixture collision simulation.
3. **M7.3 — Modular Post-Processor Engine & Machine Verification:** Deterministic G-code & machine-code generation for GRBL, LinuxCNC, Mach3/4, Haas, Fanuc, Siemens, Heidenhain, Ruida/LightBurn, and HPGL/PLT with golden G-code regression tests.
