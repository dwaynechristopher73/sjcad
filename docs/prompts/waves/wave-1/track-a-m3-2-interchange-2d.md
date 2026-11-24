# Wave 1 — Track A (`M3.2`): Tier-1 2D Exporters, Kerf Library, Clicker-Die/Tiled Output & DXF Import

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, 3 precision profiles, Tier-1 2D SVG/DXF requirements)
- `docs/decisions/008-manufacturing-and-cam.md` (§1–§2: `Export2DDocument` IR, LightBurn palette, R12/R2000 DXF rules, `Polygon2DKernel`)
- `docs/decisions/010-sketcher-ui-and-m3-topology.md` (§6: `clipper2-ts` 15-minute install spike, centroid-shifted `1e6` scaling, `94.9 mm` cross-product overflow guard, `clipper2-wasm` fallback)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `K-08` SVG/DXF, `X-06`, `X-07`, `X-08`, `X-11` DXF)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`
- `docs/architecture/OWNER-INPUTS.md` (§2, §3.4, §7: `OR-02`, `OR-07`, `OR-10`, `OR-11`) & `docs/architecture/REFERENCE-SPECS.md` (§4.1, §4.2, §5)
- `packages/interchange/package.json` and `packages/kernel/src/sketch/sketch-schema.ts`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-1-track-a` (inside isolated worktree `../sjcad-wave-1-track-a` or Swarm `workspace: "share"`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/interchange/src/2d/**` (export your public API from `packages/interchange/src/2d/index.ts`)
  - `packages/interchange/tests/2d/**`
  - `packages/interchange/package.json` (sole Wave 1 installer of `clipper2-ts`, or `clipper2-wasm` if the ADR 010 §6 spike triggers fallback)
  - `package-lock.json` (synced via `npm install` strictly for the `Polygon2DKernel` dependency)
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-a.md`
- **Forbidden Shared Files (do not modify — Coordinator-only or owned by other Wave 1 tracks):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/interchange/src/index.ts`, `packages/interchange/src/3d/**`, `packages/interchange/tests/3d/**`
  - `packages/kernel/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`, root `package.json`, `scripts/**`

---

## Goal
Based on the architecture and ownership boundaries above, implement the complete headless Tier-1 2D manufacturing interchange engine in `packages/interchange/src/2d/` covering `Polygon2DKernel`, 1:1 LightBurn SVG export, R12/R2000 DXF export, machine/material kerf profiles, clicker-die zero-kerf DXF + cutting-rule length reporting, bed-exceeding split-and-register tiled export, and DXF-to-sketch import, passing all `M3.2` ADR `011` gates (`K-08` SVG/DXF, `X-06`, `X-07`, `X-08`, `X-11` DXF).

## Technical Specification

1. **Mandatory 15-Minute `Polygon2DKernel` Install Spike (`ADR 010` §6):**
   - Define `Polygon2DKernel` port (`packages/interchange/src/2d/polygon-kernel.ts`) and isolate `clipper2-ts` (`BSL-1.0`) strictly inside `packages/interchange/src/2d/clipper2-polygon-kernel.ts`.
   - Quantize coordinates at **`1e6` (`1 nm`)** after shifting all input paths by their shared AABB centroid `(-cx, -cy)`, assert `maxAbsScaled <= 1e14`, and shift outputs back by `+(cx, cy)` so geometries above `94.9 mm` (e.g., `2000 × 1500 mm` leather panels) retain exact integer cross-products.
   - Verify all 4 ADR `010` §6 spike cases in `packages/interchange/tests/2d/polygon-kernel-spike.test.ts`: strict-TS compilation, `0.05 mm` horology micro-kerf `<= 1e-6 mm`, `2000 × 1500 mm` near-collinear diagonal accuracy, `0.15 mm` kerf-collapse diagnostic (`KERF_FEATURE_COLLAPSED`), and non-convex `minkowskiDiff` check. If `clipper2-ts` fails precision or ESM bundling, swap only the adapter file to `clipper2-wasm` behind the unchanged `Polygon2DKernel` port.

2. **Analytic `Export2DDocument` IR (`export-2d-ir.ts`):**
   - Support primitives `line`, `arc`, `circle`, `cubic-bezier`, `bspline`, and `polyline` in canonical `mm` across semantic operation layers: `cut`, `score`, `engrave`, `stitch`, `pen`, `knife`, `crease`, `construction`.
   - Normalize contour winding (CCW outer boundaries, CW inner holes) and sort inner holes before outer contours so laser-cut pieces do not drop before interior cutouts complete.

3. **Kerf Library (`kerf-library.ts` — `OR-07`, `X-08`):**
   - Key kerf presets by `(machine, material, thicknessMm, powerSpeedLabel)` with CRUD lookup and coupon-calibration helper `computeKerfFromCoupon(holeSizeMm, partSizeMm) = (holeSizeMm - partSizeMm) / 2`.
   - Seed defaults from `REFERENCE-SPECS.md` §5: **`0.14 mm`** CO2 laser on leather (`1.4 mm` baseline, flagged as reference default until shop-measured), plus fiber-laser thin steel (`0.15 mm`) and zero-kerf clicker-die (`0.00 mm`).
   - Apply half-kerf offsetting (`+kerf/2` outward on outer contours, `-kerf/2` inward on interior holes) via `Polygon2DKernel`, emitting typed `KERF_FEATURE_COLLAPSED` diagnostics when a contour vanishes or degenerates.

4. **1:1 LightBurn SVG Exporter (`svg-exporter.ts` — `X-07`, `K-08`):**
   - Emit deterministic, timestamp-free SVG with explicit `width="<W>mm" height="<H>mm" viewBox="0 0 <W> <H>"`, baked CAD `+Y`-up to SVG `+Y`-down coordinates (zero `<g transform>` wrappers), inverted arc `sweep-flag`, closed `Z` paths, and the exact ADR `008` LightBurn hex palette (`C00` `#000000` cut, `C01` `#0000FF` score, `C02` `#FF0000` engrave, `C03` `#00E000` stitch, `C04` `#D0D000` crease, `C05` `#FF8000` knife, `C06` `#00E0E0` pen, `T1` `#F36926` construction).
   - Ban `occt-wasm` `renderShapeSVG`/`toSVG` completely.

5. **R12 & R2000+ DXF Exporter (`dxf-exporter.ts` — `X-06`, `K-08`):**
   - Emit deterministic ASCII DXF supporting `AC1015` (R2000+, default, `$INSUNITS=4`, `$MEASUREMENT=1`, unique hex handles, `100` subclass markers, `LWPOLYLINE` with bulges, native `SPLINE` or profile-bounded biarc/polyline lowering) and `AC1009` (R12 compatibility mode omitting handles/subclass markers and automatically lowering splines within `PRECISION_PROFILES[profile].curveApproxToleranceMm`).

6. **Clicker-Die Profile & Tiled Bed-Exceeding Export (`clicker-die.ts`, `tiled-export.ts` — `OR-02`, `OR-10`, `OR-11`):**
   - **Clicker-Die (`OR-02`, `OR-11`):** Enforce `0.00 mm` kerf, verified closed contours (`0` open endpoints), `1:1` R12/AC1015 DXF output, and emit a deterministic `ClickerDieReport` with exact total cutting-rule length in `mm` and `in` plus optional tonnage estimate when a caller supplies a die-maker tonnage factor (returning `tonnageStatus: 'unknown_factor'` rather than guessing a shop factor).
   - **Split-and-Register Tiling (`OR-10`):** When part length exceeds a configurable laser bed (default `1016 × 610 mm`, e.g., size `34–60` belts up to `1714.5 mm`), split contours deterministically into overlapping/indexed tiles with cross-hair registration marks on the `construction` layer and emit per-tile SVG & DXF payloads.

7. **DXF-to-Sketch Importer (`dxf-importer.ts` — `G-06`, `X-11`):**
   - Parse ASCII DXF (`LINE`, `ARC`, `CIRCLE`, `LWPOLYLINE` with bulges, `POLYLINE`/`VERTEX`/`SEQEND`) respecting `$INSUNITS` scaling (converting inches `1` -> `× 25.4 mm`, mm `4` -> `× 1.0`, surfacing explicit diagnostic warnings for unitless `0` files) into valid `@sjcad/kernel` `SketchEntity[]` data (`point`, `line`, `arc`, `circle`) with `<= 1e-6 mm` round-trip geometry error across a 20-file fixture corpus.

## Non-Goals
- Do not edit `packages/app/**`, UI export dialogs, or Worker RPCs.
- Do not edit `packages/interchange/src/index.ts` (tests import directly from `../src/2d/index.js`; Coordinator wires root exports at wave close).
- Do not implement HPGL/PLT (`M4.4`) or 3D STEP/STL/3MF (`Track B`).
- Do not import `occt-wasm`, `three`, DOM/WebGL, or browser storage anywhere in `packages/interchange`.

## Verification Protocol
- Name ADR `011` Vitest tests starting with their exact metric IDs (`K-08`, `X-06`, `X-07`, `X-08`, `X-11`) so `run-benchmarks.mjs` ingests them automatically.
- Run:
  ```bash
  npm run typecheck
  npm run test:unit
  npm run build
  npm run check:bundle
  ```
- Confirm `git diff --name-only main..HEAD` touches **only** your Owned Allowlist.
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-1-track-a`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-a.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run test:unit && npm run check:bundle` pass with `0` failures/skips, including `K-08` (3-run byte-identical SVG & DXF), `X-06` (R12 & R2000 audit + biarc deviation `<=` profile chord tolerance), `X-07` (`mm` viewBox bounds `<= 1e-4 mm`, `100%` closed paths, LightBurn hex palette), `X-08` (`50 × 30 mm` plate + `10 mm` hole at `0.20 mm` kerf within `±1e-4 mm`), `X-11` (20-case DXF-to-sketch import `<= 1e-6 mm`), `OR-10` (belt `1714.5 mm` split cleanly across `1016 mm` bed with registration marks), and `OR-11` (exact cutting-rule length report).
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `packages/kernel/tests/boundaries.test.ts` passes (zero `occt-wasm`/DOM/`three`/@sjcad/app imports in `packages/interchange`), `2000 × 1500 mm` panel passes centroid-shifted `1e6` exactness above `94.9 mm`, and `git diff --name-only main..HEAD` contains zero Forbidden Shared Files.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Applying `0.20 mm` kerf to a feature narrower than `0.20 mm` emits typed `KERF_FEATURE_COLLAPSED` (never silent empty output), open contours passed to Clicker-Die export fail with a structured open-contour diagnostic, and missing die-maker tonnage factors report `unknown_factor` instead of fabricating tonnage limits.
