# Wave 8 Phase 8A — Track A (`M7.2-MULTIAXIS-CAM`): Headless 3+1 / 3+2 / 5-Axis Simultaneous CAM, Inline 2-Span Tri-Dexel & BVH Holder/Fixture Collision (`C-01`, `C-04`, `C-08`)

## Context
Read these repository files before writing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter: canonical IEEE-754 `mm`, right-handed Z-up, `machining` profile `1e-3 / 1e-5 mm`, strict headless separation — zero DOM/Three.js/`occt-wasm` imports in `@sjcad/cam`, `P-13 = 0`)*
- `docs/architecture/OWNER-INPUTS.md` *(§4 zero licensed ISO 10791-7:2020 text/tables committed)*
- `docs/decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md` *(§2 Track A architecture, §4 Tri-Dexel `<= 64/128 MiB` & CI `0.50 mm` split rules, §5 `C-08` Vericut `DECLARED-GAP`)*
- `docs/research/R11-m7-2-5axis-m7-3-posts-and-w8-ui-cam.md` *(§3.2 exact `M7.2` interfaces & functions, §4.1.1 exact 4-topology FK/IK + dual-branch pole avoidance + intrinsic Z-Y-Z & spatial X-Y-Z Euler math, §4.1.2 swarf & simultaneous surfacing + tilt-away, §4.1.3 NAS 979 & clean-room ISO 10791-7 S-piece specs, §4.1.4 inline 2-span Tri-Dexel & SoA BVH stepped-holder collision, §5.1 Probes 1A–1C, 2, 3, 3B)*
- `docs/analysis/A4-wave-8-p18-ceiling-5axis-memory-and-post-safety.md` *(§2.2 strict monolith isolation of `benchmarks/multiaxis-benchmarks.ts`, §3.1 Tri-Dexel `<= 64 MiB` auto / `<= 128 MiB` hard + `<= 128×128` preview cap, §3.2 CI 2-core V8 `it(...)` split & `0.50 mm` grid caps, §5.2 Track A Brief `H4` gate)*
- `docs/prompts/waves/wave-8/WAVE-8-MANIFEST.md`
- Verified already-merged `main` seams (post `chore/wave-8-seam-prep`):
  - `packages/cam/src/ir/cam-ir.ts`: `CamAxisTier`, `CamMachineRotaryTopology`, `CamRotaryAxisName`, `CamMachineKinematicsConfig`, `CamRotaryAnglesDeg`, `CamSetupSpec`, `CamFixtureKeepOutBox`, `CamStrategyKind`, `ToolpathMove` (`rapid`/`linear` carry `toolAxis`, `aDeg`, `bDeg`, `cAxisDeg`, `inverseTimeFeedPerMin`; `workplane` carries `rotaryDeg: CamRotaryAnglesDeg` with `aDeg`/`bDeg`/`cDeg`), `CamOperationResult`, `computeToolpathMetrics`, `assembleCamProgram`
  - `packages/cam/src/library/tool-library.ts`: `CamToolDefinition`, `CamHolderSegment`, `STARTER_SHOP_TOOL_LIBRARY`, `CamValidationError` (`KINEMATICS_LIMIT_EXCEEDED`, `TRIDEXEL_MEMORY_LIMIT_EXCEEDED`, etc.)
  - `packages/kernel/src/port/brep-kernel.ts`: existing `BRepKernel` methods (`createBox`, `createCylinder`, `createCone`, `rotateShape`, `translateShape`, `booleanFuse`, `createInterpolatedCurveShape`, `createWireFromEdgesShape`, `loftWiresShape`, `getFaceDescriptors`, `getFaceSurfaceData`, `getFaceUvBounds`, `getFacePointOnSurface`, `getFaceSurfaceNormal`, `projectPointOnFace`, `tessellate`, `isValidShape`, `getShapeMaxTolerances`, `getActiveShapeCount`, `getWasmShapeCount`) — **`0` new `BRepKernel` methods and `0` WASM rebuilds**!

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-8-track-a` (off post-Seam-Prep `main`, `workspace: "share"`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`, App JS delta **`+0 B`**).
- **Context Budget:** Target `52–62%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-8-track-a.md`).
- **Owned Allowlist (only create/edit these paths):**
  - `packages/cam/src/kinematics/multiaxis-kinematics.ts` *(new)*
  - `packages/cam/src/multiaxis/multiaxis-toolpaths.ts` *(new)*
  - `packages/cam/src/sim/tridexel-collision.ts` *(new)*
  - `packages/cam/src/benchmarks/multiaxis-benchmarks.ts` *(new — strictly isolated from runtime `cad.worker.ts`!)*
  - `packages/cam/tests/m7-2-*.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-8-track-a.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks B/C — do not modify):**
  - `packages/cam/src/index.ts` *(Coordinator wires runtime barrel after Phase 8A merges; tests import directly from `../src/{kinematics,multiaxis,sim,benchmarks}/*.js`)*
  - `packages/cam/src/{library,ir,toolpaths,posts}/**`, `packages/cam/src/sim/zmap-simulator.ts`
  - `packages/cam/{package.json,tsconfig*.json,vitest.config.ts}`, `packages/cam/tests/{smoke,m7-1-*,wave-8-seam-prep}.test.ts`
  - `packages/{kernel,interchange,leather,horology,assembly,app}/**`
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/**`, `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handson/**`
  - Root `package.json`, `package-lock.json`, `scripts/**`, `wasm/**`, `.github/**`

---

## Goal
Based on the architecture, empirical equations, and ownership boundaries above, deliver the complete 100% headless `M7.2` multi-axis CAM and volumetric Tri-Dexel + BVH collision engine inside `@sjcad/cam` — implementing exact 4-topology rotary kinematics with dual-branch pole avoidance & `<= 1.0°` subdivision, `4-axis-indexed` / `3plus2-positional` / `5-axis-swarf` / `5-axis-surface` strategies (`C-01 = 100%`), inline 2-span `Float32Array` Tri-Dexel (`<= 64 MiB` auto / `<= 128 MiB` hard) + stepped-holder/shank/fixture/table BVH collision (`C-08 = 100%`), and isolated clean-room NAS 979 & ISO 10791-7 Annex A S-piece virtual cut benchmarks (`C-04 <= 1.0 deg`), with `0` WASM rebuilds, `P-13 = 0`, `+0 B` App JS, CI `coverage < 7m30s`, and Dual `@jay` + `@hamilton` Brief `H4` certification.

## Technical Specification

1. **4-Topology Multi-Axis Kinematics, Dual-Branch Pole Avoidance & `3+2` Euler (`packages/cam/src/kinematics/multiaxis-kinematics.ts`):**
   - Implement exact `solveForwardKinematics`, `solveInverseKinematics`, `decomposeTiltedWorkplane`, and `subdivideAndSolveFiveAxisMoves` (`R11` §3.2 & §4.1.1) covering `5-axis-ac-trunnion`, `5-axis-bc-trunnion`, `5-axis-bc-head-table`, `5-axis-ab-head-head`, and `4-axis-a`/`4-axis-b`/`4-axis-c`:
     - **Dual-Branch Pole Avoidance:** At pole ($\sqrt{i^2 + j^2} < 10^{-9}$), hold previous secondary rotary angle identically; away from pole, evaluate both Branch 0 and Branch 1 (`(-A, C ± 180°)` etc.), unwrap secondary angle by `360°` multiples closest to `prevRotary`, discard branches outside `primaryLimitsDeg`/`secondaryLimitsDeg`, throw `CamValidationError('KINEMATICS_LIMIT_EXCEEDED')` if neither branch is valid, and pick the valid branch minimizing $|\Delta\theta_1| + |\Delta\theta_2|$ (cutting near-pole `|ΔC|` from `~178°` to `<= 10°`).
     - **Non-TCPC Pivot Compensation:** Support both `tcpcEnabled: true` (`machineXyzMm = tipWcsMm`) and `tcpcEnabled: false` (exact pivot-offset & head-length compensation inverted identically by `solveForwardKinematics`, round-trip tip error `<= 1e-6 mm`, tool-axis error `<= 1e-5 deg`).
     - **`3+2` Tilted Workplane Decomposition:** Return orthonormal frame, unit quaternion `[w, x, y, z]`, intrinsic Z-Y-Z `[I, J, K]` (for `G68.2`), spatial X-Y-Z `[SPA, SPB, SPC]` (for `PLANE SPATIAL`/`CYCLE800`), and `rotaryDeg`.
     - **Subdivision (`C-04 <= 1.0 deg`):** Subdivide consecutive 5-axis moves via linear tip interpolation + geodesic SLERP tool-axis interpolation whenever geodesic axis delta OR solved rotary delta exceeds `maxAxisStepDeg` (`<= 1.0°`), populating `aDeg`/`bDeg`/`cAxisDeg` on emitted `rapid`/`linear` moves and computing `inverseTimeFeedPerMin` when requested.

2. **3+1, 3+2 & 5-Axis Simultaneous Toolpaths (`packages/cam/src/multiaxis/multiaxis-toolpaths.ts`, `C-01`):**
   - **`generateIndexed4AxisOperation` (`4-axis-indexed`):** Rotate local 2.5D/3-axis child operations around `A`/`B`/`C` into WCS with safe `clearanceZMm` retract and `workplane` activate/cancel brackets.
   - **`generateTiltedWorkplane3Plus2Operation` (`3plus2-positional`):** Use `decomposeTiltedWorkplane` to orient local child operations onto arbitrary tilted planes with `workplane` activate/cancel brackets and safe clearance transitions.
   - **`generate5AxisSwarfToolpath` (`5-axis-swarf`):** Extract exact rulings directly from ruled B-Rep faces (`cone`, `cylinder`, or ruled `bspline`) via `getFaceUvBounds`, `getFacePointOnSurface`, and `getFaceSurfaceNormal`; auto-detect ruling parameter (`u` vs `v`), verify ruling straightness, offset radially by `R + stockToLeave` along outward normal, split into axial passes if height `> fluteLengthMm * 0.9`, bracket with `rtcp { enabled: true/false }`, and subdivide to `maxAxisStepDeg <= 1.0°`.
   - **`generate5AxisSurfaceToolpath` (`5-axis-surface`):** Sample UV isoparametric flowlines (`<= stepoverMm`), compute Darboux frame $(\hat{\mathbf{f}}, \hat{\mathbf{s}}, \hat{\mathbf{n}})$, apply `leadAngleDeg` and `tiltAngleDeg`, compute exact Ball/Bull-Nose/Flat tip position, run `HolderCollisionDetector` + automatic `computeTiltAwayAxis()` (verified gouge-free), apply 3-point geodesic SLERP smoothing, and enforce `maxAxisStepDeg <= 1.0°`.
   - Keep runtime module lean (`1,700–2,200` LOC combined across `kinematics` + `multiaxis` + `sim/tridexel-collision` so Track C's `P-18` cost stays `<= +8.5 KB` Brotli!).

3. **Inline 2-Span `Float32Array` Tri-Dexel & Flat SoA BVH Holder/Fixture Collision (`packages/cam/src/sim/tridexel-collision.ts`, `C-04`, `C-08`):**
   - Lock **`TRIDEXEL_DEFAULT_MAX_BYTES = 64 * 1024 * 1024`** (`<= 3,050,000` rays auto-clamped at `22 B/ray` effective budget) and **`TRIDEXEL_HARD_MAX_BYTES = 128 * 1024 * 1024`** (`<= 6,100,000` rays; throw `CamValidationError('TRIDEXEL_MEMORY_LIMIT_EXCEEDED')` before allocating if `disableAutoClamp: true` exceeds `128 MiB`).
   - Store orthogonal `X/Y/Z` ray intervals in a contiguous inline 2-span `Float32Array(totalRays * 4)` + `Uint8Array(totalRays)` span count + sparse overflow `Map<number, number[]>` (forbid nested JS array-of-arrays!).
   - Implement `TriDexelSimulator`: tilted cylinder/ball/bull-nose subtraction across `X/Y/Z` rays, `measureSurfaceDeviation(samplePointsWithNormals)` returning `VirtualCutDeviationReport` (`C-04`), and `buildPreviewMesh(maxGridDim = 128)` emitting a downsampled `<= 128×128` (`<= 0.78 MB`) `Transferable`-ready `{ positions, normals, indices, triangleCount, memoryBytes }` mesh for Track C (`P-17 = 0`).
   - Implement `HolderCollisionDetector`: flat TypedArray SoA 3D triangle BVH over part mesh + `CamFixtureKeepOutBox[]` + table half-space `z <= tableZMm` tested against exact swept capsules/cylinders for cutting flute (vs fixture/table & rapid stock strikes), non-cutting shank, and every `CamHolderSegment` in `tool.holderProfile` (vs part BVH + fixtures + table + remaining stock), plus `computeTiltAwayAxis()`.

4. **Isolated Clean-Room Benchmarks (`packages/cam/src/benchmarks/multiaxis-benchmarks.ts` — BANNED FROM `cad.worker.ts`!):**
   - `buildNas979CompositeFrustum(kernel)`: Square `140×140×15` base + `45°`-rotated `92×92×10` diamond boss + `Ø84×8` circular boss + `15°`-tilted `15°`-half-angle cone frustum (`R_bot=36, H=30`) via existing `BRepKernel` (`maxTol <= 1e-4 mm`, `P-13 = 0`).
   - `buildIso10791SPiece(kernel)`: Clean-room parametric double-curved ruled thin-wall S-rib (`160 mm` length, `24 mm` S-amplitude, `30 mm` height, `4.0 mm` wall thickness, continuous twist `-12° -> +15° -> -12°`) via `createInterpolatedCurveShape` + `createWireFromEdgesShape` + `loftWiresShape([wBot, wTop], { isSolid: true, ruled: true })` (**zero licensed ISO text, tables, or drawings**).
   - `runC04VirtualCutBenchmark(kernel, options)` (default high-res `0.25 mm` / `360` rulings for desktop `bench`, overridable to `0.50 mm` / `72–120` rulings for fast CI unit tests) and `runC08SeededCollisionSuite(kernel)` covering all 5 seeded collision classes (rapid flute strike, shank graze, ER20 stepped holder strike, fixture keep-out strike, table crash) + clean safe pass + tilt-away recovery.

5. **CI-Safe Vitest Suites (`packages/cam/tests/m7-2-*.test.ts`):**
   - Split tests cleanly across `m7-2-kinematics.test.ts` (pure TS `500` poses × `4` topologies + near-pole + `3+1`/`3+2` Euler, `{ timeout: 15_000 }`) and `m7-2-multiaxis-and-tridexel.test.ts`:
     - **Separate `it(...)` blocks (`{ timeout: 30_000 }`)** for NAS 979 virtual cut (`it` #1) and ISO 10791-7 S-piece virtual cut (`it` #2), sharing one `beforeAll`/`afterAll` `OcctWasmBRepKernel` asserting `P-13 = 0`.
     - Cap CI unit Tri-Dexel pitch to **`0.50 mm`** (`1.31 MiB`), CI swarf rulings to **`72–120`**, and CI BVH part test meshes to **`<= 5,000` triangles** so CI `coverage` stays `< 7m30s` (`A4` §3.2).
     - Emit leading-ID `[value=<num>]` test titles for `C-01`, `C-04`, and `C-08`.

## Non-Goals
- Do not write any post-processor dialects or G-code text strings (`M7.3` belongs strictly to Track B).
- Do not edit `packages/cam/src/index.ts`, any existing `M7.1` file, `packages/kernel/**`, or `packages/app/**`.
- Do not add `BRepKernel` methods, rebuild WASM, or commit any licensed ISO 10791-7 standard text/tables.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
git diff --name-only main..HEAD
```
Confirm `boundaries.test.ts` (`5/5`), App JS delta **`+0 B` (`<= 456,000 B`)**, `P-13 = 0`, and fast CI-safe unit timings. Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-8-track-a.md` recording 4-topology FK/IK errors, near-pole `|ΔC|`, NAS 979 & S-piece `C-04` deviations and `maxAxisStepDeg`, `C-08` 5-class collision table, and Tri-Dexel peak RAM.

**Mandatory Dual Merge Gate (ADR `018` §4):** PR may NOT merge without **BOTH**:
1. **`@jay` (`jay-verifier`):** `CERTIFIED PASS` (3-layer QA, allowlist, `npm run verify`, `+0 B` `P-18`, CI `coverage < 7m30s` & `verify < 20m`), **AND**
2. **`@hamilton` (`hamilton-analyst`):** Brief `H4` **`METROLOGY & CONVERSION CERTIFIED PASS`** (`A4` §5.2: `<= 1e-5 deg`/`<= 1e-6 mm` 4-topology IK/FK, `C-04 <= 1.0 deg` & `<= 0.05 mm` Tri-Dexel / `<= 1e-3 mm` analytic contact, `C-08` `100%` 5-class catch & `0` false positives, `<= 64/128 MiB` Tri-Dexel cap, `0` licensed ISO text, `P-13 = 0`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass (`0` errors/warnings/skipped); 4-topology IK/FK round-trip holds `<= 1e-5 deg` & `<= 1e-6 mm` across 500 poses; near-pole dual-branch keeps `|ΔC| <= 10°`; `C-04` NAS 979 & clean-room S-piece pass with `maxAxisStepDeg <= 1.0°`, analytic contact `<= 1e-3 mm`, Tri-Dexel deviation `<= 0.05 mm`, and `0` gouges; `C-08` catches `100%` of all 5 seeded collision classes with `0` false positives and verified tilt-away recovery; `P-13 = 0`, certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `@sjcad/cam` remains 100% headless (`boundaries.test.ts` `5/5`, `0` `occt-wasm` imports), `benchmarks/multiaxis-benchmarks.ts` stays cleanly isolated from runtime modules, App JS delta is `+0 B` (`<= 456,000 B`), `git diff --name-only main..HEAD` touches exclusively Track A's Owned Allowlist, and CI `coverage < 7m30s`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Out-of-range rotary poses throw `CamValidationError('KINEMATICS_LIMIT_EXCEEDED')`; off-plane tool axes on 4-axis single-rotary machines throw `KINEMATICS_LIMIT_EXCEEDED`; oversized Tri-Dexel grids auto-clamp strictly `<= 64 MiB` by default and reject explicit `disableAutoClamp: true` requests `> 128 MiB` with `CamValidationError('TRIDEXEL_MEMORY_LIMIT_EXCEEDED')` prior to buffer allocation; and `C-08` G-code Vericut sub-facet remains honestly declared as out-of-scope (`DECLARED-GAP`).
