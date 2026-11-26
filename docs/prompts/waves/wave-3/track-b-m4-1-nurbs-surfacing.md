# Wave 3 — Track B (`M4.1`): NURBS & Freeform Surfacing Core, Patch Continuity (`U-01`), Surface Analysis (`U-02`) & Sketch Splines + `G2` (`S-02`/`S-03`)

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, right-handed Z-up, 3 precision profiles `horology`/`machining`/`leather`, strict headless kernel separation, `occt-wasm` confined strictly to `packages/kernel/src/adapter/occt-wasm-kernel.ts`)
- `docs/architecture/OWNER-INPUTS.md` (`OR-03` draft-angle inspection with pull direction and undercut flagging for `MG-4`/`HG-1` cast patterns)
- `docs/decisions/006-surfacing-and-leathercraft.md` (hybrid native `occt-wasm` + pure-TS Cox-de Boor NURBS evaluator, Gordon `NetworkSrf`, registered `M4.1` `occt.offset()` open-face spike)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `S-02`, `S-03`, `S-05`, `U-01`, `U-02`, `P-03`, `P-07`, `P-13`; §9 Declared Gaps review trigger for `S-06` `planegcs` 1,000-var sketch and `G3`/Class-A `DECLARED-GAP`)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-3/WAVE-3-MANIFEST.md`
- `docs/decisions/013-test-strength-gates.md` (ESLint `Q-04` zero-warning rule, `PERF-1a` `S-05` & `PERF-1b` cache preservation, §7.1 `P-07 <= 1,100 ms` desktop ceiling)
- `docs/research/R2-leathercraft-and-surfacing.md` (§1–§3 NURBS surfacing contracts, Cox-de Boor `D0`/`D1`/`D2`, Gordon `NetworkSrf`, UV recovery)
- Existing verified seams on `main`:
  - `packages/kernel/src/port/brep-kernel.ts` & `packages/kernel/src/adapter/occt-wasm-kernel.ts` (`#edgeAdjacencyCache`, `#surfaceFlagsCache`, `#runBooleanWithSimplifyFallback`, `checkpoint()`/`releaseSince()`)
  - `node_modules/occt-wasm/dist/{index,types,raw-types}.d.ts` (ground truth for `occt-wasm@5.18.1` bindings)
  - `packages/kernel/src/sketch/sketch-schema.ts` *(read-only — frozen during Wave 3)*
  - `packages/kernel/src/sketch/{profile-extractor,sketch-modify}.ts` & `packages/kernel/src/sketch/solver/{sketch-solver,constraints,dogleg-solver,sparse-linear-algebra}.ts`
  - `packages/kernel/tests/{sketch-m3-4a,sparse-linear-algebra,perf-1b-cache-and-topology,boundaries}.test.ts`

### Verified `occt-wasm@5.18.1` Binding Inventory (Zero-Fabrication Reference)
- **Verified Present:** `nurbsSurface`, `bsplineSurface`, `makeBSplineEdge`, `makeBezierEdge`, `interpolatePoints`, `interpolatePointsWithTangents`, `approximatePoints`, `loft`, `loftWithVertices`, `loftWithHistory`, `sweepFull`, `sweepWithHistory`, `fillSurface`, `makeFaceOnSurface`, `edgeOnSurface`, `makeNonPlanarFace`, `outerWire`, `addHolesInFace`, `removeHolesFromFace`, `fixWireOnFace`, `buildCurves3d`, `offset`, `offsetWithHistory`, `thicken`, `thickenWithHistory`, `sew`, `sewAndSolidify`, `buildSolidFromFaces`, `split`, `section`, `sectionPlane`, `surfaceData`, `surfaceCurvature`, `surfaceNormal`, `pointOnSurface`, `uvBounds`, `uvFromPoint`, `projectPointOnFace`, `classifyPointOnFace`, `meshShape`, `getNurbsCurveData`, `curveData`, `curveDegreeElevate`, `curveKnotInsert`, `curveKnotRemove`, `curveSplit`, `projectPointOnEdge`.
- **Verified Absent (Must Compose — Do Not Hallucinate Bindings):** `sewFaces` (use `sew` / `sewAndSolidify` / `buildSolidFromFaces`), `extend`/`extendSurface`, standalone `trim`/`trimSurface` (`trimLaw` is sweep-law only), and standalone `untrim`/`untrimSurface`.

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-3-track-b` (inside Swarm `workspace: "share"` or `../sjcad-wave-3-track-b`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/surfacing/**` *(new directory + subpath barrel `packages/kernel/src/surfacing/index.ts`)*
  - `packages/kernel/src/port/brep-kernel.ts` *(strictly additive methods/types only; zero edits to existing signatures)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(strictly additive methods only)*
  - `packages/kernel/src/sketch/sketch-spline.ts` *(new file)*
  - `packages/kernel/src/sketch/profile-extractor.ts`
  - `packages/kernel/src/sketch/sketch-modify.ts`
  - `packages/kernel/src/sketch/solver/sketch-solver.ts`
  - `packages/kernel/src/sketch/solver/constraints.ts`
  - `packages/kernel/src/sketch/solver/dogleg-solver.ts`
  - `packages/kernel/tests/m4-1-*.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-3-track-b.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 3 tracks — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts` *(Coordinator wires root re-exports in `chore/wave-3-close`; tests import from `../src/surfacing/index.js` and `../src/sketch/sketch-spline.js`)*
  - `packages/kernel/src/sketch/sketch-schema.ts` *(100% untouched — keeps `ExtendedSketchEntity`/`ExtendedSketchConstraint` frozen so `packages/app/src/sketch/*` compiles with zero breaks)*
  - `packages/kernel/src/sketch/sketch-project-text.ts`, `packages/kernel/src/sketch/solver/sparse-linear-algebra.ts`
  - `packages/kernel/src/document/**`, `packages/kernel/src/features/**`, `packages/kernel/src/parameters/**`, `packages/kernel/src/bench/**`, `packages/kernel/tests/boundaries.test.ts`, `packages/kernel/package.json`
  - `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`
  - `docs/handson/**`, root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, implement `M4.1` headless NURBS & freeform surfacing core inside `packages/kernel`: execute ADR `006`'s `occt.offset()` open-face spike, add strictly additive surfacing operations to `BRepKernel`/`OcctWasmBRepKernel`, build the pure-TS Cox-de Boor NURBS evaluator, surface builders/editors (including Gordon `NetworkSrf`, composed trim/untrim/extend, knit, thicken), `U-01` patch continuity checker (`G0`/`G1`/`G2`), and all 5 `U-02` surface analysis tools (including `OR-03` draft-angle undercut map), and add 2D sketch fit-point/control-point splines + `G2` continuity (`S-02` = 21, `S-03` = 100%) without touching `sketch-schema.ts` or regressing `PERF-1a`/`PERF-1b`/`P-13`.

## Technical Specification

1. **ADR `006` `occt.offset()` Open-Face Spike & Strictly Additive `BRepKernel` / `OcctWasmBRepKernel` Extensions (`port/brep-kernel.ts`, `adapter/occt-wasm-kernel.ts`):**
   - **Mandatory Pre-Implementation Spike:** Test empirically inside `OcctWasmBRepKernel` whether `occt.offset()` / `occt.offsetWithHistory()` accepts open single faces (planar, cylindrical, and freeform NURBS) cleanly and yields valid geometry. If `occt.offset()` fails or produces degenerate/invalid geometry on open single faces, route open-face offsetting cleanly through the verified fallback (`thickenWithHistory()` -> extract opposite face, or pure-TS NURBS normal-offset refit via `nurbsSurface`) and document the exact empirical findings (inputs tested, pass/fail behavior, chosen implementation path) in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-3-track-b.md`.
   - Add strictly additive surfacing types (`NurbsCurveSpec`, `NurbsSurfaceSpec`, `SurfaceKind`, `ExactSurfaceGeometry`, `SurfaceCurvatureSample`, `FillSurfaceBoundarySpec`, `FillSurfaceParams`, etc.) and additive `BRepKernel` methods backed exclusively by the verified `occt-wasm@5.18.1` bindings listed in Context:
     - Curves/wires: `createNurbsEdgeShape`, `createBezierEdgeShape`, `createInterpolatedCurveShape` (with optional start/end tangents via `interpolatePointsWithTangents`).
     - Surfaces/faces: `createNurbsSurfaceShape` (`nurbsSurface`), `createBSplineSurfaceShape` (`bsplineSurface`), `loftWiresShape` (open-shell ruled/smooth `loft`), `sweepWireShape` (1-rail & 2-rail `sweepFull`), `fillSurfaceShape` (`fillSurface` with `G0`/`G1`/`G2` boundary support, interior points & guides), `makeFaceOnSurfaceShape`, `addFaceHolesShape` / `removeFaceHolesShape` (`addHolesInFace` / `removeHolesFromFace`), `offsetOpenFaceShape` (ADR `006` spike path), `thickenShape` (`thicken` / `thickenWithHistory`), `sewShapes` (`sew` / `sewAndSolidify`), and `splitFaceShape` (`split`).
     - Queries: `getFaceSurfaceData` (`surfaceData`), `getFaceSurfaceCurvature` (`surfaceCurvature`), `getFaceSurfaceNormal` (`surfaceNormal`), `getFacePointOnSurface` (`pointOnSurface`), `getFaceUvBounds` (`uvBounds`), `getFaceUvFromPoint` (`uvFromPoint`), and `classifyFacePoint` (`classifyPointOnFace`).
   - **Strict Preservation Guard:** Make zero edits to existing `BRepKernel` method signatures or existing `OcctWasmBRepKernel` hot paths. Preserve `#edgeAdjacencyCache`, `#surfaceFlagsCache`, `#runBooleanWithSimplifyFallback`, `P-03 <= 50 ms`, `P-07 <= 1,100 ms`, and `P-13` `0` JS/WASM leaks (`checkpoint()`/`releaseSince()` + `try/finally` release for every internal sub-shape handle).

2. **Pure-TS Headless Surfacing Modules (`packages/kernel/src/surfacing/**`, subpath barrel `src/surfacing/index.ts`):**
   - Keep `packages/kernel/src/surfacing/**` 100% free of `occt-wasm`, DOM, Three.js, and external npm imports (consumes `BRepKernel` port only — verified by `boundaries.test.ts`).
   - **Cox-de Boor NURBS Evaluator (`nurbs-eval.ts`):**
     - Implement rational & non-rational B-spline curve and tensor-product NURBS surface evaluation returning `D0` position, `D1` tangents (`Su`, `Sv`), `D2` second derivatives (`Suu`, `Suv`, `Svv`), unit normal, first & second fundamental forms (`E, F, G`, `L, M, N`), Gaussian/mean/principal curvatures and principal/ruling directions, plus mesh-vertex UV reconstruction via closest-point Newton projection / `getFaceUvFromPoint`.
   - **Surface Construction & Editing Builders:**
     - `createRuledSurface`, `createLoftedSurface`, `createSweptSurface` (1-rail & 2-rail), `createBoundarySurface` / `createFillSurface`, and **Gordon `NetworkSrf`** (`createNetworkSurface`: pure-TS compatible U-curve & V-curve loft-U + loft-V − bilinear/tensor-product intersection surface fed back into `kernel.createNurbsSurfaceShape`).
     - `offsetSurface`, `knitSurfaces` (open shell or solidified closed shell via `sew` / `sewAndSolidify`), and `thickenSurface`.
     - **Composed `trimSurface`, `untrimSurface`, and `extendSurface`** (explicitly composed in pure TS + verified OCCT primitives because `occt-wasm@5.18.1` lacks standalone `extend`/`trim`/`untrim` bindings):
       - `trimSurface`: compose via `splitFaceShape` (selecting retained fragment by reference point/UV classification) or `edgeOnSurface` + wire + `makeFaceOnSurfaceShape` / `addFaceHolesShape`.
       - `untrimSurface`: compose via `getFaceSurfaceData` -> full untrimmed `createNurbsSurfaceShape` (or `removeFaceHolesShape` for inner trims, or analytic UV-rect face via `makeFaceOnSurfaceShape`).
       - `extendSurface`: compose via pure-TS NURBS boundary pole/knot extrapolation (preserving boundary `G1`/`G2` tangent/curvature continuity) fed into `createNurbsSurfaceShape`, or analytic domain expansion + `makeFaceOnSurfaceShape`.
   - **`U-01` Patch Continuity Checker:**
     - Evaluate shared-seam continuity between two adjacent surface patches across deterministic arc-length/parameter samples:
       - `G0` position gap (`<= profile.brepToleranceMm`),
       - `G1` unit-normal angle deviation (`<= 0.05 deg`),
       - `G2` relative normal-curvature jump (`|κ1 - κ2| / max(|κ1|, |κ2|, ε) <= 1%`).
     - Return structured per-sample diagnostics (`maxG0Mm`, `maxG1Deg`, `maxG2Pct`, `g0Pass`, `g1Pass`, `g2Pass`, worst sample location). Keep `G3`/Class-A explicitly out of scope as `DECLARED-GAP` per ADR `011`.
   - **`U-02` All 5 Surface Analysis Tools (Headless Structured Output):**
     1. **Zebra reflection stripe field:** compute reflected ray/stripe scalar intensity across sampled UV or tessellated mesh vertices for configurable stripe direction, count, and view vector.
     2. **Curvature map:** compute per-sample/per-vertex Gaussian (`K`), Mean (`H`), and principal curvatures (`kMin`, `kMax`) + min/max summary stats.
     3. **Curvature comb:** evaluate ordered points, principal normals, signed curvature magnitudes, and scaled comb tip positions along 3D NURBS/B-Rep edges or 2D sketch splines.
     4. **Draft-angle map (`OR-03` / `MG-4` / `HG-1`):** evaluate signed draft angle relative to an explicit pull-direction `Vec3` and minimum draft threshold (`minDraftAngleRad`), classifying every sample/face region as `'positive' | 'neutral' | 'undercut'` and returning explicit undercut counts, indices, and worst undercut angle.
     5. **Point / surface deviation map:** compute point-to-surface and surface-to-surface signed/unsigned distances returning `minMm`, `maxMm`, `meanMm`, `rmsMm`, and per-sample deviation vectors.

3. **2D Sketch Fit-Point & Control-Point Splines + `G2` Continuity (`S-02`, `S-03`):**
   - **Keep `packages/kernel/src/sketch/sketch-schema.ts` 100% Untouched:** Do not edit `SketchEntity`, `SketchConstraint`, `ExtendedSketchEntity`, `ExtendedSketchConstraint`, `SketchData`, or `ExtendedSketchData` (guarantees zero breakage in `packages/app/src/sketch/*`).
   - Create `packages/kernel/src/sketch/sketch-spline.ts` exporting additive types and pure-TS 2D spline math:
     - `SketchSplineEntity` (`kind: 'spline'`, `mode: 'controlPoint' | 'fitPoint'`, `degree`, `startPointId`, `endPointId`, `controlPointIds` / `fitPointIds`, optional `weights`, optional `knots`, `closed?: boolean`), plus natural/clamped cubic B-spline interpolation for fit-point splines and exact `D0`/`D1`/`D2` + signed curvature `κ(t) = (x'y'' - y'x'') / (x'^2 + y'^2)^(3/2)`.
     - `SketchG2Constraint` (`kind: 'g2'`, joining two curves — spline-spline, spline-arc, or spline-line — at shared/referenced endpoint enforcing coincident position, collinear tangent `G1`, and matching signed curvature `κ` `G2`).
     - Additive union types `M4SketchEntity = ExtendedSketchEntity | SketchSplineEntity`, `M4SketchConstraint = ExtendedSketchConstraint | SketchG2Constraint`, and a standalone structurally-identical interface `M4SketchData<TEntity extends M4SketchEntity = M4SketchEntity, TConstraint extends M4SketchConstraint = M4SketchConstraint> { readonly plane: SketchPlaneRef; readonly entities: readonly TEntity[]; readonly constraints: readonly TConstraint[]; }` *(do NOT alias `SketchData<M4SketchEntity, M4SketchConstraint>`, because frozen `sketch-schema.ts:294` constrains `SketchData` to `ExtendedSketchEntity`/`ExtendedSketchConstraint` and would fail `TS2344`; the standalone structural interface stays 100% assignable to `SketchData` & `ExtendedSketchData` for existing callers)*.
   - **Contravariant Widening:**
     - `profile-extractor.ts`: accept `readonly M4SketchEntity[]` in `extractSketchProfiles`, discretizing splines adaptively to chord tolerance so closed spline-bounded regions extract exact DCEL profiles & Green's-theorem areas (`S-08` preserved).
     - `sketch-modify.ts`: widen inputs contravariantly to support `M4SketchEntity` / `M4SketchConstraint` (mirror, offset, trim, extend, linear/circular pattern on splines), updating `SketchModifyResult` to `readonly sketch: M4SketchData<TEntity, TConstraint>` while keeping default type parameters `= ExtendedSketchEntity` / `= ExtendedSketchConstraint` so existing `SketchEntity` / `ExtendedSketchEntity` callers remain 100% backward-compatible.
     - `solver/{sketch-solver,constraints,dogleg-solver}.ts`: widen both `SketchSolveResult<TEntity extends M4SketchEntity = SketchEntity>` (`sketch-solver.ts:29`) and `SketchSolver.solve<TEntity extends M4SketchEntity = SketchEntity>` with `constraints: readonly M4SketchConstraint[]`; implement `G2` constraint residual & Jacobian (bringing total supported constraints to **21** for `S-02`: 18 base + `symmetric` + `collinear` + `g2`) plus spline endpoint/tangent/curvature participation in the solver.
   - **Preserve `PERF-1a` `S-05` & Review `S-06`:** Leave `sparse-linear-algebra.ts` untouched, preserve `dogleg-solver.ts` sparse `LDL^T` drag-solve speed (`<= 4 ms` @ 150 / `<= 16 ms` @ 400 vars) and `S-04` exact diagnostics, and record an explicit ADR `011` §9 review note for `S-06` (1,000 coupled vars / optional `@salusoft89/planegcs` WASM adapter) in your handoff report.

4. **Benchmark & Regression Suites (`packages/kernel/tests/m4-1-*.test.ts`):**
   - Author comprehensive Vitest tests emitting exact leading-ID + `[value=<num>]` titles auto-ingested by `packages/kernel/scripts/run-benchmarks.mjs` with zero harness edits:
     - `S-02: ... [value=21]` (verifies all 21 constraint kinds including `G2` curvature continuity solving spline-arc and spline-spline joins to profile tolerance).
     - `S-03: ... [value=100]` (verifies fit-point and control-point 2D splines, adaptive DCEL profile extraction, and spline modify ops).
     - `U-01: ... [value=<boundPct>]` (verifies `G0 <= profile.brepToleranceMm`, `G1 <= 0.05 deg`, `G2 <= 1%` across joined NURBS / `NetworkSrf` / `fillSurface` patches; `<boundPct>` in the static test title is an honest verified upper bound `<= 1`, asserted in-test via `expect(result.maxG2Pct).toBeLessThanOrEqual(<boundPct>)` so the reported figure is never fabricated).
     - `U-02: ... [value=5]` (verifies all 5 headless surface analysis tools: zebra, curvature map vs analytic sphere/cylinder closed form, curvature comb vs analytic circle/helix, draft-angle map with `OR-03` undercut flagging on drafted vs undercut faces, and deviation map vs known offset).
   - Include dedicated tests for the ADR `006` `occt.offset()` open-face spike, composed `trim`/`untrim`/`extend`, `knit`/`thicken`, and `P-13` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`) after every test and failure path.

## Non-Goals
- Do not modify `packages/kernel/src/sketch/sketch-schema.ts`, `packages/kernel/src/index.ts`, or `packages/kernel/src/document/**` (UI and `DocumentSession` surface features queue cleanly into Wave 4).
- Do not add `verb-nurbs`, `@salusoft89/planegcs`, or any external npm dependency to `packages/kernel/package.json`.
- Do not implement `G3` / Class-A surfacing (remains `DECLARED-GAP` per ADR `011`) or Sub-D / T-splines.
- Do not touch `packages/app/**`, `packages/leather/**`, `packages/interchange/**`, or `docs/benchmarks/**`.

## Verification Protocol
- Run full headless checks and confirm zero forbidden edits:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  git diff --name-only main..HEAD
  ```
- Confirm `packages/kernel/tests/boundaries.test.ts`, `sketch-m3-4a.test.ts`, `sparse-linear-algebra.test.ts`, `perf-1b-cache-and-topology.test.ts`, `property/booleans.prop.test.ts`, `property/sketch-solver.prop.test.ts`, and all new `m4-1-*.test.ts` suites pass with `0` failures and `0` skipped tests.
- Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-3-track-b.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, explicitly recording:
  1. Empirical ADR `006` `occt.offset()` open-face spike outcome (and fallback path if used), and
  2. Explicit ADR `011` §9 `S-06` (`planegcs` 1,000-var sketch) review disposition.
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop starting new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-3-track-b`, write the session handoff report, and exit cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass with `0` errors, `0` warnings, and `0` skipped tests; `m4-1-*.test.ts` emits and passes `S-02 ... [value=21]`, `S-03 ... [value=100]`, `U-01 ... [value=<boundPct>]` (`<= 1`, asserting `G0 <= brepTol`, `G1 <= 0.05 deg`, `G2 <= 1%`), and `U-02 ... [value=5]` (all 5 analysis tools incl. `OR-03` draft undercut detection), with `P-13` `0` JS/WASM leaks and empirical ADR `006` spike + `S-06` review documented in the handoff report.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `packages/kernel/src/sketch/sketch-schema.ts` and `sparse-linear-algebra.ts` are untouched, existing `occt-wasm-kernel.ts` caches (`#edgeAdjacencyCache`, `#surfaceFlagsCache`, `#runBooleanWithSimplifyFallback`) and `boundaries.test.ts` (`5/5`) + `@sjcad/app` tests pass with `0` regressions, zero non-existent `occt-wasm` bindings (`sewFaces`, standalone `extend`/`trim`/`untrim`) are called, and `git diff --name-only main..HEAD` touches exclusively Track B's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Invalid surfacing and spline inputs — `U-01` intentional kink (`> 0.05 deg`) and curvature-discontinuous (`> 1%`) seams, `U-02` negative/undercut draft faces relative to pull vector, degenerate NURBS knot vectors or mismatched pole grids, non-convergent/conflicting `G2` sketch constraints, and invalid open-face offset/trim/extend parameters — are explicitly detected and reported via structured diagnostics/errors with `0` silent passes and `0` leaked JS/WASM handles.
