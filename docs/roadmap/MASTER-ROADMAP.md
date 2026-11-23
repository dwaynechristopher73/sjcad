# SJ Cad — Master Roadmap

> Aligned strictly with [NORTH-STAR.md](../architecture/NORTH-STAR.md). Every milestone decomposes into vertical slices sized for a single bounded Gemini coding session (40–65% context, 70% hard handoff ceiling).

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
  - Verified Layer 1 (`npm run verify` PASS), Layer 2 (live visible-cursor `browser` subagent playtest PASS on `http://127.0.0.1:4173`), Layer 3 (`gh` CLI authenticated & READY).
- **Research Deep Dive `R5` (`d86ddf6`, `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`) -> ADR `010` (`010-sketcher-ui-and-m3-topology.md`) — COMPLETED & LOCKED:**
  - Verified `occt.meshShape` `faceGroups` (`indexStart/3` + `faceHash` -> canonical 0-based `faceIndex`), `M2.3a`/`M2.3b` Sketcher SVG overlay + orthographic normal-to-sketch camera + latest-wins 60 FPS Worker drag protocol, `M3.1` `occt-wasm@5.18.1` `EvolutionData.*Indexed` persistent naming & solid modeling traps, and `M3.2` `clipper2-ts` (`1e6` centroid-shifted scaling & `94.9 mm` cross-product overflow bound) — locked in ADR `010`.

---

## Milestone 2 — 2D Parametric Sketcher, Constraint Solver & Profile Extrusion
1. **M2.1 — Precision Profiles & Headless Sketch/Solver Core (`packages/kernel`) — COMPLETED (`be858e8` / `d0137e3`):**
   - Document `PrecisionProfile` (`horology`, `machining`, `leather`) + UI display unit conversion (`mm`, `µm`, `in`), deterministic `SET_PRECISION_PROFILE` undo/redo, and profile-keyed B-Rep cache signatures.
   - Sketch entity model (`point`, `line`, `circle`, 5-DOF `arc`, rectangle macro) + all 18 geometric/dimensional constraints + pure-TS Hybrid Powell Dogleg / LM solver with SVD/QR diagnostics verified to `<= 1e-6 mm` (`horology`) and `< 1e-7` analytical Jacobian accuracy.
2. **M2.2 — Closed Profile Detection & Extrude / Revolve Features (`packages/kernel` + minimal `packages/app` union shims) — COMPLETED (`0163672` / `c712d39`):**
   - Automatic DCEL half-edge closed-loop & inner-hole profile detection (`profile-extractor.ts`) from solved 2D sketches (`< 1e-9 mm²`).
   - Verified `occt-wasm` Wire -> Face -> `addHolesInFace` (CW hole winding locked) -> `Extrude` (`new`/`join`/`cut`/`intersect`; `blind`/`symmetric`/`through`), `Revolve`, and normalized `tessellateWithFaces` (`[triStart, triCount, faceIndex]`) integrated into `DocumentSession` with upstream dependency invalidation, multi-body boolean consumption, deterministic undo/redo, and zero handle leaks (`getActiveShapeCount() === 0`).
   - Minimal compile-time exhaustiveness shims in `packages/app` (`dom.ts`, `state.ts`, `main.ts`) keeping `npm run verify` 100% green (`38` Vitest + `2` Playwright).
3. **M2.3a — Interactive 2D Sketcher Workbench UI (`packages/app` + minimal `faceGroups` evaluation plumbing) — COMPLETED (`7fadf26`, Merged PR #2 `eb76dd5`, CI `45153517868`):**
   - Grounded in `R5` §1 & ADR `010`: Precision Profile (`horology` / `machining` / `leather` via `SET_PRECISION_PROFILE`) & Display Unit (`mm` / `µm` / `in`) switcher; Worker protocol expansion (`faceGroups` zero-copy transfer via `tessellateWithFaces`, `INSPECT_PLANAR_FACES`, `SOLVE_SKETCH_PREVIEW` latest-wins 60 FPS coalescer).
   - Unlocked `SKETCH` ribbon tab, Origin plane (`top`/`front`/`right` -> `XY`/`XZ`/`YZ`) + `faceGroups` planar B-Rep face hover/picking, dedicated `OrthographicCamera` normal-to-sketch snap (`camera.up = frame.yAxis`) + clean 3D camera restore, pooled zero-allocation HTML/SVG 2D screen-space overlay, adaptive grid/snapping, drawing tools (Select/Drag, Line, Rectangle, Circle, Arc, Point, Construction toggle), 10 geometric constraints, closed-profile shaded highlight, live DOF badge & color coding, and sketch-local + document-level atomic undo/redo.
   - Verified via ADR `009` Layer 1 (`npm run verify`, 39 Vitest + 3 Playwright), Layer 2 (live visible-cursor `browser` subagent visual QA), and Layer 3 GitHub Actions CI (`45153517868`).
4. **M2.3b — Inline Dimension Editing, Extrude/Revolve PropertyManagers, 3D Sketch Wireframes & Golden E2E (`packages/app`) — COMPLETED (`9492599`, Merged PR #3 `35cb4b1`, CI `45206444974`):**
   - Inline dimension placement & popover `<input>` editing (`sketch-tool-dimension`, `sketch-dim-label-*`, `sketch-dim-input`), Extrude & Revolve PropertyManagers (profile selection, extent/direction, `new`/`join`/`cut`/`intersect` operation, zero-Worker main-thread ghost previews), persistent 3D committed sketch wireframes with interactive 3D profile picking, M2.3a polish follow-ups (`.viewport-controls` narrow-width overflow, `#planarFacesPromises` `.catch` eviction), and full Feature Tree / Timeline edit integration for sketches, extrudes, and revolves.
   - Verified via ADR `009` Layer 1 (`npm run verify`, 39 Vitest + 4 Playwright including golden `sketch-to-solid.spec.ts`), Layer 2 (live visible-cursor `browser` subagent visual QA), `@verifier` PASS, and Layer 3 GitHub Actions CI (`45206444974`). **Milestone 2 is 100% complete.**

## Milestone 3 — Solid Modeling Suite & Tier-1 Production Interchange (SVG / DXF / STEP)
1. **M3.1 — Core Parametric 3D Features & Persistent Topology (ADR `010` §5, split into 4 bounded vertical slices for 45–65% context target):**
   - **M3.1a — Persistent Topological Naming (`EvolutionData.*Indexed`), Compound Unwrapping & Solid Dressing (`Fillet`, `Chamfer`, `Shell`, `Boolean`) (`packages/kernel` + minimal `packages/app` union shims) — COMPLETED (`f3f7db1`, Merged PR #4 `4e27da0`, CI `45258264881`):**
     - Executed registered M3.1 Test #1 spike (`m3-1-spike.test.ts`): locked `occt.shellWithHistory` sign convention (`+` inward, `-` outward, `facesToRemove = []` requiring `offsetWithHistory + Cut`), `occt.circularPattern` `angle / count` step semantics (seed included at `i = 0`), `EvolutionData.*Indexed` layouts, and `edgeToFaceMap` seam detection.
     - Built pure-TS `TopologyTagTable` (`faceTags`, `edgeTags`), `TopoFaceSelector`/`TopoEdgeSelector`, centroid-sorted `#split0`/`#split1` tags, canonical adjacent-face-pair edge tags (`edge(tagA,tagB)#k`), geometric-fingerprint fallback, and `MISSING_TOPOLOGY_REF` / `FAULTY_EDGES` diagnostics.
     - Enforced mandatory `TopoDS_Compound` unwrapping (`#extractSolids`), read-only `checkpoint()`/`releaseSince()` arena discipline, R5 §2.3 `PrecisionProfile` tolerance plumbing, and full `DocumentSession` transactional undo/redo for `fillet`, `chamfer`, `shell`, and standalone `boolean` (`51/51` Vitest, `4/4` Playwright, `getActiveShapeCount() === 0`).
   - **M3.1b — Datum Planes/Axes, Patterns, Mirror, Loft & Sweep (`packages/kernel` + minimal `packages/app` union shims) — COMPLETED (`85b05b6`, Merged PR #5 `fd724f5`, CI `45277956136`):**
     - Zero-handle analytical `DatumPlane` (`offsetFromPlane`, `throughThreePoints`, `normalToEdgeAtParam`, `midPlane`) & `DatumAxis` (`twoPoints`, `cylinderFaceAxis`, `planeIntersection`) integrated with `SketchPlaneRef`, `RevolveAxis`, `Mirror`, and `CircularPattern` (`getActiveShapeCount() === 0` on datum-only documents).
     - `Mirror` (`mirrorWithHistory` + `fixFaceOrientations` + `:mirror:` tags), `LinearPattern` & `CircularPattern` (`located`/`translateWithHistory`/`rotateWithHistory`, explicit `equalFullCircle | totalSpan | stepAngle` semantics, `'bodies' | 'fuse'`), `Loft` (`loftWithHistory` + wire orientation alignment + optional apex vertices), and `Sweep` (`sweepWithHistory` with healed `TopoDS_Wire` sections + holed-profile boolean subtraction + evolution remapping, `SweepMode.Fixed`, `TransitionMode.Transformed`, `curvilinearEquivalence: false`, auto `lawLength = getLength(spine)`, R5 §2.3 tolerances across `horology`/`machining`/`leather`), plus all 3 `M3.1a` `@verifier` hardening fixes (`60/60` Vitest, `4/4` Playwright, `getActiveShapeCount() === 0`).
   - **M3.1c-1 — 3D Edge/Face Topology Picking & Solid Dressing Workbench UI (`Fillet`, `Chamfer`, `Shell`, `Boolean`) (`packages/app` + opt-in `EdgeDescriptor.samplePoints`) — ACTIVE NEXT (`feat/m3-1c-1-topology-picking-and-dressing-ui`):**
     - Opt-in read-only `getEdgeDescriptors(shapeId, { includeSamples: true })` polyline sampling for straight & curved edges; Worker `INSPECT_EDGES` / `INSPECT_FACES` RPCs + structured `TopologyOperationError` (`MISSING_TOPOLOGY_REF`, `FAULTY_EDGES`, `INVALID_SOLID_OPERATION`) propagation; 3D viewport edge & multi-face hover/selection picking (`topology-picker.ts`) + faulty-edge red highlight + read-only `window.__sjcadProject3D`.
     - `.ribbon-panel` narrow-width `overflow-x: auto` polish, `SOLID → MODIFY` ribbon group, full create/edit PropertyManagers for `Fillet`, `Chamfer`, `Shell`, and `Boolean`, golden Playwright E2E (`solid-dressing.spec.ts`), and mandatory ADR `009` Layer 2 live visual browser QA.
   - **M3.1c-2 — 3D Datum Visualization & Patterns / Mirror / Loft / Sweep Workbench UI (`packages/app`) — QUEUED NEXT:**
     - 3D translucent `DatumPlane` & `DatumAxis` renderer (`datum-renderer.ts`) wired into Sketch Plane Pick Mode (`Sketch on DatumPlane`) & `Revolve` axis selection (`DatumAxis`), `SOLID → CONSTRUCT / PATTERN / SWEEP & LOFT` ribbon groups, full create/edit PropertyManagers for `DatumPlane`, `DatumAxis`, `Mirror`, `LinearPattern`, `CircularPattern`, `Loft`, and `Sweep` (reusing `M3.1c-1`'s edge/face picker), golden Playwright E2E (`datums-patterns-loft-sweep.spec.ts`), and mandatory ADR `009` Layer 2 live visual browser QA.
2. **M3.2 — Tier-1 Production SVG & DXF Exporters (`packages/kernel`, ADR `008` & ADR `010` §6):**
   - `Polygon2DKernel` (`clipper2-ts` `BSL-1.0` with centroid-shifted `1e6` scaling + 15-min install spike), 1:1 true-scale SVG and R12/R2000 DXF exporters with named operation layers (`cut`, `score`, `engrave`, `stitch`, `pen`, `knife`, `construction`), exact kerf compensation, closed-contour winding verification, and LightBurn/RDWorks/plotter validation tests.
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
