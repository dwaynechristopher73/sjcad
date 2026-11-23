# ADR 008: Two-Tier Manufacturing Interchange (SVG/DXF/HPGL/XCAF STEP) & Headless Multi-Axis CAM

- **Status:** Accepted (Architecture Baseline for Milestones 3, 4, 5 & 7)
- **Date:** 2026-11-22
- **Milestone:** Milestones `M3.2`, `M3.3`, `M4.4`, `M5.3`, and `M7.1`–`M7.3`
- **Depends On:** [ADR 001](./001-kernel-selection.md), [ADR 002](./002-app-stack.md), [ADR 004](./004-autonomous-workflow-and-domain-architecture.md), [ADR 005](./005-sketch-solver.md)
- **Grounded In:** [R4-manufacturing-and-cam.md](../research/R4-manufacturing-and-cam.md), cross-checked with `R2` and `R3` against `occt-wasm@5.18.1`.

---

## Decisions

1. **Zero-Dependency Headless Tier-1 2D Exporters (`SVG`, `DXF`, `HPGL/PLT`) Over Analytic `Export2DDocument`:**
   - Implement native headless serializers inside `packages/kernel/src/export/` consuming an analytic `Export2DDocument` IR (`line`, `arc`, `circle`, `cubic-bezier`, `bspline`, `polyline`) with semantic operation layers (`cut`, `score`, `engrave`, `stitch`, `pen`, `knife`, `crease`, `construction`).
   - **Ban `occt-wasm` `renderShapeSVG`/`toSVG` from manufacturing output** (pixel-space inspection tool lacking `mm` `viewBox`, closed `Z` contours, semantic layers, and kerf).
   - **SVG (LightBurn / RDWorks / Inkscape):** Explicit `width="<W>mm" height="<H>mm" viewBox="0 0 <W> <H>"`, baked CAD `+Y`-up to SVG `+Y`-down transform (zero `<g transform>` wrappers), inverted arc `sweep-flag`, deterministic LightBurn hex palette (`C00` `#000000` cut, `C01` `#0000FF` score, `C02` `#FF0000` engrave, `C03` `#00E000` stitch, `C04` `#D0D000` crease, `C05` `#FF8000` knife, `C06` `#00E0E0` pen, `T1` `#F36926` construction), closed `Z` paths, CCW outer / CW hole normalization, and inner-holes-before-outer-cut ordering.
   - **DXF (`AC1009` R12 & `AC1015` R2000+):** R2000+ default with `$INSUNITS=4`, `$MEASUREMENT=1`, unique hex handles, `100` subclass markers, `LWPOLYLINE` with bulges, and native `SPLINE` (or bounded-chord `biarc`/`polyline`); R12 mode omits handles/subclass markers and automatically lowers splines to profile-bounded biarcs/polylines.
   - **HPGL / PLT (Knife & Pen Plotters):** Exact `40 plu/mm` (`1016 plu/in`), `IN;PA;SP<n>;PU;PD;...;PU;SP0;`, plus exact drag-knife swivel-arc/overcut kinematics ($R_{\text{spindle}} = \sqrt{R^2 + r_b^2}$) and tangential-knife corner lift-and-rotate rules.

2. **Unified `Polygon2DKernel` Port Backed by Clipper2 (`BSL-1.0`, `1e6` Integer Scale = `1 nm`):**
   - Introduce `packages/kernel/src/port/polygon-kernel.ts` backed by `clipper2-ts` (`BSL-1.0`, pure TS) in M3–M5 and optionally upgradeable to `clipper2-wasm` in M7 behind the same port.
   - Standardize integer scale at **`1e6` (`1 nm` resolution)** across both R2 (leather seam allowances & NFP hide nesting) and R4 (laser half-kerf offsetting $\pm k/2$ with `KERF_FEATURE_COLLAPSED` diagnostics, and Tier-2 2.5D pocketing/adaptive clearing).

3. **XCAF STEP AP214/AP242 Export + Companion Manufacturing Setup Sheet (`M3.3` / `M5.3`):**
   - Upgrade `BRepKernel` in M3.3 to use verified `occt-wasm` `XCAFDocument` (`addShape`, `addChild`, `addSubShape`, `exportSTEP({ unit: 'mm', schema: 'AP214' | 'AP242' })`, `importXCAFFromSTEP`) for named solids, hierarchical assemblies, and color-coded faces.
   - Because `occt-wasm` does not bind `XCAFDoc_MaterialTool` or `XCAFDoc_DimTolTool` (PMI/GD&T), pair STEP exports with a deterministic **Companion Manufacturing Setup Sheet** (`setup-sheet.json` + printable `setup-sheet.md`) keyed by exact XCAF body/face names carrying WCS (`G54`–`G59`), raw stock, material grades, and `horology`/`machining` tolerances.

4. **Hybrid Tier-2 Multi-Axis CAM, Canonical Toolpath IR & Modular Post-Processors (`M7.1`–`M7.3`):**
   - Reject embedding monolithic mesh-only `Kiri:Moto` and reject relying solely on 3-axis-only `OpenCAMLib` (retained only as an optional 3-axis drop-cutter accelerator behind a `MeshCamKernel` port).
   - Build headless 2.5D (Clipper2 + exact arcs + trochoidal clearing), 3-axis (BVH drop-cutter + OCCT B-Rep finish refinement), 4-axis indexed (`3+1`), `3+2` positional, and 5-axis simultaneous (`XYZ+IJK` via OCCT `surfaceNormal`/`pointOnSurface` + BVH holder collision tilt avoidance) inside `packages/kernel/src/cam/`.
   - Emit a single controller-agnostic `CamProgram` / `ToolpathMove` IR consumed by pure-function `PostProcessor` modules targeting **GRBL**, **LinuxCNC**, **Mach3/4**, **Haas NGC**, **Fanuc**, **Siemens Sinumerik**, **Heidenhain TNC**, and **HPGL/PLT** (keeping LightBurn/Ruida on lossless SVG/DXF interchange).
   - Run off-thread Web Worker stock & collision simulation via **Z-Map (`Float32Array`)** for 2.5D/3-axis and **Tri-Dexel + BVH** for 4/5-axis undercuts and fixture checks.

## Registered Pre-Milestone Spikes (`Unverified — needs spike`)
- **M3.2 Spike:** Validate `clipper2-ts` vs `clipper2-wasm` ESM packaging, strict-TS compatibility, and Vite ES Worker loading behind `Polygon2DKernel`.
- **M7.1 / M7.3 Spikes:** (1) Validate `@opencamlib/opencamlib` ESM/Worker compatibility if used as an optional 3-axis accelerator; (2) validate LinuxCNC 5-axis `G43.4` kinematics dialect options; (3) require an isolated hardware-validated spike before ever adding proprietary Ruida `.rd` binary packet export.
