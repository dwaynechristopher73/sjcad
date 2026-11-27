# Wave 7 — Track B (`M7.1-CAM-CORE`): Headless Multi-Axis CAM Core Foundation — Tool/Stock/WCS IR, 2.5D Milling, Hybrid 3-Axis Drop-Cutter & `Float32Array` Z-Map Stock/Gouge Simulator

## Context
Read these repository files before writing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter: canonical IEEE-754 `mm`/`rad`, right-handed Z-up, `machining` profile `1e-3 / 1e-5 mm`, strict headless separation — zero Three.js/DOM/browser-storage/`occt-wasm` imports in `@sjcad/cam`)*
- `docs/architecture/OWNER-INPUTS.md` *(§2 Haas Mini Mill / Tormach 1100MX class CNC defaults, §7 `OR-08` owner-first post-processor sequencing — zero premature G-code post lock-in in `M7.1`!)*
- `docs/research/R10-m6-3-kinematics-w7-ui-horology-and-m7-1-cam-prep.md` *(§3.1 exact `metric-registry.ts` `C-01`–`C-11` definitions, §3.3 exact `CamProgram`/`ToolpathMove` IR, 2.5D analytic arc/pocket/adaptive/drill/thread-mill, hybrid `getFaceSurfaceData()` + upward-culled BVH 3-axis drop-cutter, Z-Map gouge simulator & `C-10` knife bridge, §3.4 Probe 2 measured baselines)*
- `docs/analysis/A3-wave-7-bundle-strategy-kinematics-and-cam-readiness.md` *(§3.2 CI unit Z-Map/BVH sizing so CI `coverage < 7m30s`, §3.3 `<= 16M` `64 MiB` auto / `<= 25M` `100 MiB` hard Z-Map RAM caps & adaptive chord + SoA plane BVH for `C-09 <= 10 s`, §4.2 conservative `406 × 279 × 254 mm` machine envelope & Al 6061 / Brass C36000 / 304–316L Stainless `reference-default` feeds/speeds + `OR-08` controller-agnostic IR lock)*
- `docs/decisions/008-manufacturing-and-cam.md`, `docs/decisions/017-m6-3-kinematics-m7-1-cam-and-wave-7-architecture.md`, & `docs/prompts/waves/wave-7/WAVE-7-MANIFEST.md`
- Verified already-merged read-only seams on `main` (post `chore/wave-7-seam-prep`, which added `"@sjcad/interchange": "*"` to `packages/cam/package.json`):
  - `packages/cam/src/index.ts` *(read-only during Wave 7!)*: `CAM_PACKAGE_META`, `CamAxisTier`, `PostProcessorDialect`, `CamToolSpec`, `CamOperationSpec`, `getCamPrecisionProfile`
  - `packages/interchange/src/index.ts`: `createClipper2PolygonKernel`, `Polygon2DKernel`, `Export2DDocument`, `Contour2D`, `Curve2D`, `compensateContourForKnife`, `compensateDragKnifeContour`, `compensateTangentialKnifeContour`, `simulateDragKnifeTip` (`knife-kinematics.ts` — already passing `C-10` at `0.015 mm <= 0.05 mm`!)
  - `packages/kernel/src/index.ts` & `packages/kernel/src/port/brep-kernel.ts`: `Vec2`, `Vec3`, `BoundingBox`, `BRepKernel`, `tessellate`, `tessellateWithFaces`, `getFaceSurfaceData`, `getFacePointOnSurface`, `getFaceSurfaceNormal`, `projectPointOnFace`, `getEdgeDescriptors`, `getFaceDescriptors`, `getBoundingBox`, `createBox`, `createCylinder`, `createSphere`, `createTorus`, `createCone`, `booleanCut`, `booleanFuse`, `getActiveShapeCount`, `getWasmShapeCount`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-7-track-b` (`workspace: "share"` or `../sjcad-wave-7-track-b`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Context Budget:** Target `52–62%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-7-track-b.md`).
- **Owned Allowlist (only create/edit these paths):**
  - `packages/cam/src/library/tool-library.ts` *(new)*
  - `packages/cam/src/ir/cam-ir.ts` *(new)*
  - `packages/cam/src/toolpaths/milling-25d.ts` *(new)*
  - `packages/cam/src/toolpaths/knife-cam-adapter.ts` *(new)*
  - `packages/cam/src/toolpaths/drop-cutter-3axis.ts` *(new)*
  - `packages/cam/src/sim/zmap-simulator.ts` *(new)*
  - `packages/cam/tests/m7-1-*.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-7-track-b.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks A/C — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/cam/src/index.ts` *(Coordinator wires re-exports in `chore/wave-7-close`; tests import directly from `../src/{library,ir,toolpaths,sim}/*.js`)*
  - `packages/cam/{package.json,tsconfig*.json,vitest.config.ts}`, `packages/cam/tests/smoke.test.ts`
  - `packages/{kernel,interchange,leather,horology,assembly,app}/**`
  - `docs/handson/**`, `wasm/**`, root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture, registry contracts, and ownership boundaries above, deliver the complete 100% headless `M7.1` Multi-Axis CAM Core Foundation inside `@sjcad/cam` — shipping the Tool Library + Stock/WCS + strictly controller-agnostic `CamProgram` IR (`0` G-code strings before `M7.3` `OR-08`), 2.5D milling (`C-03 === 100%` analytic `G2`/`G3` arcs, multi-island Clipper2 pocketing, `C-06 <= target + 2°` adaptive clearing, drilling/tapping/boring/helical thread milling), hybrid analytic + SoA BVH 3-axis surfacing (`C-01` 2.5D/3-axis incl. `G-10` pencil/rest, `C-02 <= 1e-3 mm`, `C-09 <= 10 s`), memory-bounded `Float32Array` Z-Map stock & gouge simulator (`C-05` `0` gouges across 10 parts), and zero-duplication `C-10` knife CAM bridge (`P-13 = 0`, `+0 B` App JS).

## Technical Specification

1. **Tool Library & CNC Shop Presets (`packages/cam/src/library/tool-library.ts`):**
   - Define `CamToolDefinition` covering `flat-endmill`, `ball-endmill`, `bull-nose`, `chamfer`, `drill`, `tap`, `boring-bar`, `thread-mill`, `laser`, `drag-knife`, and `tangential-knife` with `toolNumber`, `lengthOffsetRegister`, `diameterOffsetRegister`, `diameterMm`, `cornerRadiusMm`, `tipAngleDeg`, `fluteLengthMm`, `shankDiameterMm`, `overallStickoutMm`, optional stepped `holderProfile` (for `M7.2` `C-08`), and default feeds/speeds.
   - Provide `STARTER_SHOP_TOOL_LIBRARY`, `DEFAULT_CNC_ENVELOPE_MM` (`406 × 279 × 254 mm` Haas/Tormach conservative intersection per `A3` §4.2), and Al 6061-T6 / Brass C36000 / 304–316L Stainless conservative feed/speed/engagement presets — every uncalibrated default explicitly tagged **`sourceTag: 'reference-default'`**.
   - Provide structured `CamValidationError` rejecting invalid geometry (`diameterMm <= 0`, `cornerRadiusMm > diameterMm / 2`, `fluteLengthMm <= 0`, `stepoverMm <= 0`, etc.).

2. **Stock, WCS & Controller-Agnostic `CamProgram` IR (`packages/cam/src/ir/cam-ir.ts`):**
   - Define `CamStockDefinition` (`'box' | 'cylinder' | 'solid'`), `CamWcsFrame` (`'G54'..'G59'`, `originMm`, orthonormal axes), `CamSetupSpec` (stock + WCS + optional vise/clamp keep-out AABBs for `M7.2`), `ToolpathMove` discriminated union (`comment`, `wcs`, `tool-change`, `spindle`, `coolant`, `rapid`, `linear`, `arc-cw`, `arc-ccw`, `drill-cycle`), `CamOperationResult`, and `CamProgram` (`operations`, `estimatedTimeSec`, `totalCutLengthMm`, `rapidLengthMm`, `analyticArcCount`, `linearMoveCount`, `maxEngagementAngleDeg`).
   - Enforce the **`OR-08` non-lock-in invariant**: zero G-code text generation and zero controller dialect post-processor code in `M7.1` (`M7.3` lowers `CamProgram` IR into dialect G-code).

3. **2.5D Milling & `C-10` Knife Bridge (`packages/cam/src/toolpaths/{milling-25d,knife-cam-adapter}.ts`):**
   - **`generate2DContourToolpath` (`C-03 === 100%`):** Accept analytic `Contour2D` (`line`/`arc`/`circle`/`polyline` from `@sjcad/interchange`) or polygon rings. On analytic circular/arc geometry (without topological collapse), compute exact analytic offset radius $R' = R \pm r_{\text{tool}}$ and emit native `arc-cw`/`arc-ccw` IR moves with exact `(I, J, 0)` center offsets — zero faceting on circular profiles! Support tangent lead-in/out arcs, helical ramp entry, multi-pass `stepdownMm`, and `face`/`slot`/`chamfer`/`engrave` modes.
   - **`generate2DPocketToolpath`:** Use `@sjcad/interchange` `createClipper2PolygonKernel()` (`1e6` centroid-shifted scale) to offset `[outerCCW, ...islandsCW]` iteratively inward by `-toolRadius` then `-stepoverMm` until collapse, ordering rings cleanly via containment tree with helical entry and smooth links.
   - **`generate2DAdaptiveToolpath` (`C-06 <= targetEngagementDeg + 2.0°`):** Derive $a_e = R(1 - \cos\theta_{\max})$, dynamically track remaining uncut stock, measure cutter-arc engagement across $[\phi - \pi/2, \phi + \pi/2]$, and insert trochoidal peel arcs with micro-lift `trochoid-return` links in corners/slots so measured max engagement stays `<= targetEngagementDeg + 2.0°` across the entire test pocket.
   - **`generateDrillCycleToolpath` & `generateHelicalThreadMillToolpath` (`G-10`):** Emit canonical `drill-cycle` moves (`spot`, `standard`, `peck`, `chip-break`, `rigid-tap`, `bore`) plus continuous helical `arc-cw`/`arc-ccw` thread-milling passes (`ΔZ = pitchMm` per `360°`).
   - **`knife-cam-adapter.ts` (`C-10`):** Wrap `@sjcad/interchange` `compensateContourForKnife()` (plus `compensateDragKnifeContour` / `compensateTangentialKnifeContour` / `simulateDragKnifeTip` in `knife-kinematics.ts`) directly into `CamProgram` IR moves (`<= 0.05 mm` tracking fidelity, zero duplicated knife math).

4. **Hybrid 3-Axis Surface Drop-Cutter (`packages/cam/src/toolpaths/drop-cutter-3axis.ts` — `C-01`, `C-02`, `C-09`, `G-10`):**
   - Implement exact vertical cutter contact $z_{\text{tip}}(x, y)$ for **Flat**, **Ball**, and **Bull-Nose/Toroidal** endmills.
   - **Hybrid Two-Path Contact Engine (`R10` Probe 2 & `A3` §3.3):**
     1. **Analytic Face Path (`kernel.getFaceSurfaceData()`):** Extract `plane`, `cylinder`, `cone`, `sphere`, and `torus` faces once before rasterizing (zero WASM calls inside inner loops) -> closed-form contact (`<= 1e-12 mm` deviation, `< 20 ms` for `200K` points!).
     2. **Freeform/Trimmed Mesh BVH + B-Rep Refinement Path:** Tessellate via `kernel.tessellateWithFaces()`, cull downward triangles (`nz <= -1e-6`), build a zero-GC flat TypedArray SoA XY BVH with precomputed triangle plane/barycentric caches (`nx, ny, nz, invDenom, d00, d01, d11`) + `nodeMaxZ` pruning, use adaptive along-pass chord bisection (`0.5 mm` base step subdivided where chord error `> toleranceMm`), and refine `bspline` contact heights via `projectPointOnFace()`/`getFaceSurfaceNormal()` when `toleranceMm <= 1e-3 mm` — guaranteeing **`C-02 <= 1e-3 mm`** AND **`C-09 <= 10,000 ms`** (`desktop`).
   - Implement all five 3-axis strategies: **`3d-parallel`**, **`3d-waterline`**, **`3d-scallop`** (slope-adapted $s = 2\sqrt{2Rh - h^2}\cos\alpha$), **`3d-pencil`** (`G-10` concave crease/fillet tracing), and **`3d-rest`** (`G-10` consuming a `ZMapStockSnapshot` mask where `currentStockZ - targetZ > restThresholdMm`).

5. **Volumetric `Float32Array` Z-Map Stock & Gouge Simulator (`packages/cam/src/sim/zmap-simulator.ts` — `C-05`):**
   - Allocate deterministic `Float32Array(nx * ny)` with automatic pitch cap `Math.max(requestedPitchMm, Math.sqrt((stockX * stockY) / 16_000_000))` (**`<= 64 MiB`** default) and hard explicit opt-in cap **`25M` cells (`100 MiB`)** (`A3` §3.3).
   - Rasterize swept `linear` and `arc-cw`/`arc-ccw` cutting moves at `<= 0.5 * min(dx, dy)` step for flat/ball/bull-nose cutters, verify **`C-05`** (`gougeMm = targetZ - heights[i] > toleranceMm` -> `CamGougeViolation[]`), and export `ZMapStockSnapshot` (including `restStockMm` for `3d-rest` and downsampled `<= 256×256` preview mesh helper ready for Wave 8 UI `P-17 = 0`).

6. **CI-Safe Vitest Suites (`packages/cam/tests/m7-1-*.test.ts`):**
   - Keep CI unit Z-Map grids `<= 500×500` and CI unit BVH test meshes `<= 10K` triangles (`{ timeout: 30_000 }` on multi-op suites) so CI `coverage` stays `< 7m30s` (`A3` §3.2), while providing an explicit `C-09` `100×100 mm @ 0.1 mm` benchmark helper callable by Wave 7 Close desktop `bench`.
   - Emit leading-ID `[value=<num>]` test titles covering **`C-01`** (100% of 2.5D/3-axis `MUST-MATCH` rows + `G-10` rest/pencil/thread-mill), **`C-02`** (`<= 1e-3 mm` on sphere, torus, and freeform), **`C-03`** (`100%` analytic `G2`/`G3` arcs preserved on circular bosses/holes), **`C-05`** (`0` gouges beyond tolerance across **10 distinct test parts** + `100%` detection of seeded `>= 0.02 mm` gouges), **`C-06`** (emit engagement overshoot `[value=<max(0, measuredMaxEngagementDeg - targetEngagementDeg)>]` `<= 2` deg matching `metric-registry.ts:1263-1265` on test pocket), **`C-09`** (timed `100×100 @ 0.1 mm` parallel finish `<= 10,000 ms`), and **`C-10`** (`<= 0.05 mm` knife bridge), with `P-13 = 0` leaks after every test.

## Non-Goals
- Do not write any G-code post-processors or controller strings (`C-07` stays in `M7.3` per `OR-08`), and do not implement 3+2 / 4-axis / 5-axis simultaneous or Tri-Dexel holder collision (`C-04`/`C-08` stay in `M7.2`).
- Do not modify `packages/cam/src/index.ts`, `packages/cam/package.json`, `packages/interchange/**`, `packages/horology/**`, `packages/kernel/**`, or `packages/app/**`.
- Do not duplicate `clipper2-ts` polygon offsetting or `knife-kinematics.ts` math already in `@sjcad/interchange`.

## Verification Protocol & Dual Build-Gate Sign-Off
Run headless checks and diff isolation:
```bash
npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
git diff --name-only main..HEAD
```
Confirm `boundaries.test.ts` (`5/5`), App JS delta `+0 B` (`<= 439,500 B`), `P-13 = 0`, and fast CI-safe unit runtimes. Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-7-track-b.md` (`SESSION-REPORT-TEMPLATE.md`) recording exact `C-02` deviations (sphere/torus/freeform), `C-03` arc count, `C-05` 10-part gouge table, `C-06` peak engagement angle, `C-09` desktop compute ms, and Z-Map RAM usage.

**Mandatory Dual Merge Gate (ADR `017` §4):** Track B PR may NOT merge without **BOTH**:
1. **`@jay` (`jay-verifier`):** `CERTIFIED PASS` (3-layer QA, file allowlist, `npm run verify`, `+0 B` `P-18`, CI `< 7m30s` `coverage`), **AND**
2. **`@hamilton` (`hamilton-analyst`):** Pillar 3 Brief `H4` **`METROLOGY & CONVERSION CERTIFIED PASS`** (`C-02 <= 1e-3 mm`, `C-03 === 100%` arcs, `C-05` `0` gouges across 10 parts + seeded catch, `C-06 <= target + 2°`, `C-09 <= 10 s`, `C-10 <= 0.05 mm`, `<= 64 MiB` auto / `<= 100 MiB` hard Z-Map RAM, `0` G-code strings).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass (`0` errors/warnings/skipped); `m7-1-*.test.ts` passes `C-01` (100% 2.5D/3-axis + `G-10`), **`C-02 <= 1e-3 mm`** (sphere/torus/freeform), **`C-03 === 100%`** analytic `arc-cw`/`arc-ccw` moves, **`C-05`** (`0` gouges across 10 parts + seeded `>= 0.02 mm` catch), **`C-06 <= target + 2°`**, **`C-09 <= 10,000 ms`** desktop, **`C-10`** knife IR bridge, and `P-13 = 0`, certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `@sjcad/cam` stays 100% headless (`boundaries.test.ts` `5/5`, `0` `occt-wasm` imports), `0` G-code strings or post-processor dialects emitted in `M7.1`, `sourceTag: 'reference-default'` on all uncalibrated CNC shop presets, App JS delta is `+0 B` (`<= 439,500 B`), and `git diff --name-only main..HEAD` touches exclusively Track B's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Oversized Z-Map requests auto-clamp to `<= 16M` cells (`64 MiB`) and reject `> 25M` cells (`100 MiB`) explicitly; invalid tool geometry (`diameter <= 0`, `cornerRadius > R`), tool wider than pocket width (empty/collapsed offset), non-orthonormal WCS frames, or negative stepdown throw structured `CamValidationError`s without leaking WASM handles (`P-13 = 0`).
