# Active Next Session Prompt — Milestone 2 Slice M2.2: DCEL Closed-Loop Profiles & Verified `occt-wasm` Extrude / Revolve / Booleans

> **Status:** ACTIVE NOW (running on top of landed `M2.1` `be858e8`, `infra/live-qa-and-ci` `1315abe`/`c7ef2aa`, and Research Spec `R5` `d86ddf6`).
> **Goal:** Implement headless DCEL closed-loop & inner-hole profile extraction (`profile-extractor.ts`), verified `occt-wasm` Wire/Face/Extrude/Revolve/Boolean/PlanarFace/`tessellateWithFaces` methods (including `R5` §1.1 `faceGroups` `faceHash -> faceIndex` normalization), and `DocumentSession` dependency evaluation + boolean consumption in `packages/kernel` (plus 3 minimal compile-time exhaustiveness shims in `packages/app`), verified against analytical horology & machining solid volumes with zero leaked WASM handles.

---

## Copy-Ready Prompt (Paste into Your Fresh Gemini Builder Session)

```markdown
## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/005-sketch-solver.md`, `docs/decisions/009-live-browser-and-ci-verification.md` (and `001`, `003`)
4. Relevant Research Specs:
   - `docs/research/R1-sketch-solver-and-brep.md` (Sections 3.5–3.7, 4.3–4.4, 5.1, and 6)
   - `docs/research/R5-sketcher-ui-and-m3-brep-topology.md` (Section 1.1: `occt.meshShape` `faceGroups` `faceHash -> faceIndex` normalization catch)
5. Prior Handoff Reports: `docs/handoffs/sessions/2026-11-22-m2-1.md`, `docs/handoffs/sessions/2026-11-22-infra-live-qa-and-ci.md`
6. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`
7. Existing files to inspect before editing:
   - `packages/kernel/src/index.ts`
   - `packages/kernel/src/port/brep-kernel.ts`
   - `packages/kernel/src/adapter/occt-wasm-kernel.ts`
   - `packages/kernel/src/document/feature-schema.ts`
   - `packages/kernel/src/document/document-session.ts`
   - `packages/kernel/src/sketch/sketch-schema.ts`
   - `packages/kernel/src/sketch/solver/sketch-solver.ts`
   - `packages/app/src/ui/dom.ts`, `packages/app/src/ui/state.ts`, `packages/app/src/main.ts`

- **Active Slice ID:** `M2.2`
- **Target Git Branch:** `feat/m2-2-profiles-and-extrude-revolve` (branch from current verified HEAD containing `M2.1`, `infra/live-qa-and-ci`, and `R5`)
- **Slice Classification:** Kernel-Primary + Minimal `packages/app` Type-Exhaustiveness Shims (Layer 1 mandatory headless `npm run verify`; Layer 2 `N/A — no new UI workflows, verified by existing Playwright E2E`; Layer 3 `gh` preflight)
- **Active Precision Profiles Tested:** `horology` (`1e-4 mm` B-Rep / `1e-5 mm` boolean fuzzy & wire healing / `1e-5 mm` loop weld / `1e-6 mm` solver), `machining` (`1e-3 mm` / `1e-4 mm` / `1e-5 mm`), `leather` (`5e-2 mm` / `1e-3 mm` / `5e-3 mm` / `1e-4 mm`)

## Goal
Based on the repository context, ADR 005, ADR 009, R1, and R5 §1.1 above, implement **Milestone 2 Slice M2.2 (Closed Profile Detection & Sketch-to-BRep Extrude / Revolve / Booleans)** cleanly in `packages/kernel` with deterministic undo/redo, upstream dependency invalidation, multi-body boolean consumption, zero WASM handle leaks (`getActiveShapeCount() === 0`), and minimal compile-time exhaustiveness shims in `packages/app` so `npm run verify` passes 100% with zero regressions.

## Exact Scope & File Plan
### 1. `packages/kernel` (100% Headless — Zero DOM / Three.js)
1. **Create `packages/kernel/src/sketch/profile-extractor.ts`:**
   - Export `SketchProfileId`, `SketchProfileSegment` (`line` | `arc` with exact angular-bisector `mid: Vec2`, `startAngle`, signed `sweepAngle` in `(-2π, 2π)` | `circle`), `SketchProfileLoop`, `SketchProfileRegion`, and `extractSketchProfiles(entities: readonly SketchEntity[], toleranceMm: number): readonly SketchProfileRegion[]`.
   - Implement exact DCEL half-edge extraction (R1 §4.3):
     - Discard `construction === true`, `point` entities, and degenerate segments (`length <= toleranceMm`).
     - Compute exact pairwise intersections (Line–Line, Line–Arc/Circle, Arc/Circle–Arc/Circle) plus endpoint-on-interior splits within `toleranceMm`; split curves into elementary non-crossing segments; deduplicate overlapping segments; weld vertices within `toleranceMm`.
     - Preserve unintersected full `circle` entities directly as single-segment closed loops.
     - Prune dangling edges incident to degree-`<2` vertices iteratively.
     - Sort outgoing half-edges CCW at each vertex by lexicographic `(tangentAngle, signedCurvature)` where `κ = +1/R` (CCW arc), `0` (line), `-1/R` (CW arc); walk minimal bounded cycles (`next(h) = prevCCW(twin(h))`).
     - Compute exact Green's-theorem analytical signed area (`A_line` + `A_arc` exact formula from R1 §4.3); keep CCW bounded cycles (`signedArea > toleranceMm^2`).
     - Build the containment forest via AABB reject + exact analytical ray-vs-line/arc crossing parity; assign deterministic `SketchProfileId`s; emit even-depth outer CCW loops paired with their direct children reversed to strictly CW `holeLoops` (`net area = outerLoop.signedArea + sum(holeLoops.signedArea) > 0`).
2. **Extend `packages/kernel/src/port/brep-kernel.ts` & `packages/kernel/src/adapter/occt-wasm-kernel.ts`:**
   - Export `PlanarFaceInfo`, `TessellatedMeshWithFaces` (with normalized `faceGroups: Int32Array` storing `[triStart, triCount, faceIndex]` triples where `faceIndex` is the canonical 0-based `TopExp::MapShapes('face')` index per R5 §1.1), and extend `BRepKernel` with:
     - `createPlanarFaceFromProfile(frame: SketchPlaneFrame, region: SketchProfileRegion, toleranceMm: number): ShapeId`
     - `extrudeShape(shapeId: ShapeId, vector: Vec3): ShapeId`
     - `revolveShape(shapeId: ShapeId, axisPoint: Vec3, axisDirection: Vec3, angleRad: number): ShapeId`
     - `translateShape(shapeId: ShapeId, offset: Vec3): ShapeId`
     - `rotateShape(shapeId: ShapeId, axisPoint: Vec3, axisDirection: Vec3, angleRad: number): ShapeId`
     - `booleanFuse(baseId: ShapeId, toolIds: readonly ShapeId[], fuzzyToleranceMm: number): ShapeId`
     - `booleanCut(baseId: ShapeId, toolIds: readonly ShapeId[], fuzzyToleranceMm: number): ShapeId`
     - `booleanIntersect(baseId: ShapeId, toolIds: readonly ShapeId[], fuzzyToleranceMm: number): ShapeId`
     - `getSurfaceArea(shapeId: ShapeId): number`
     - `isValidShape(shapeId: ShapeId): boolean`
     - `getPlanarFaces(shapeId: ShapeId): readonly PlanarFaceInfo[]`
     - `resolvePlanarFaceFrame(shapeId: ShapeId, selector: PlanarFaceSelector): SketchPlaneFrame`
     - `tessellateWithFaces(shapeId: ShapeId, options?: TessellationOptions): TessellatedMeshWithFaces`
   - Enforce all ADR 005 §4 + R5 §1.1 `occt-wasm` adapter rules:
     1. Keep `Vec3 <-> { x, y, z }` conversions private inside `occt-wasm-kernel.ts`.
     2. In `getPlanarFaces` / `resolvePlanarFaceFrame`, always inspect `occt.shapeOrientation(face)` and negate `surfaceData(face).normal` when `'reversed'`. Re-match planar faces using `faceIndex` first, falling back to geometric `(normalHint, centroidHint)` match when topology shifts.
     3. Build circular arcs using `occt.makeArcEdge(start3D, mid3D, end3D)` (never `makeCircleArc`), splitting arcs with `|sweepAngle| > 1.5 * Math.PI` into two equal sub-arcs.
     4. Build planar faces via `makeWire` -> `healWire(..., toleranceMm)` -> `makeFace` -> `addHolesInFace`. **Verify and lock the exact `addHolesInFace` hole-wire winding expectation in the very first `sketch-brep.test.ts` test** (`isValidShape === true` and `|getSurfaceArea(face) - region.area| <= toleranceMm * perimeter`), flipping with `occt.reverseShape` if OCCT requires it and locking that convention permanently.
     5. In `tessellateWithFaces`, note R5 §1.1's verified catch: raw `occt.meshShape()` emits `[triStart, triCount, faceHash]` (not `faceIndex`). Copy typed arrays into standalone `ArrayBuffer`s and normalize the 3rd element of each triple to canonical 0-based `TopExp::MapShapes('face')` `faceIndex` (matching `PlanarFaceSelector.faceIndex`), verifying `faceGroups` ordering in `sketch-brep.test.ts`.
     6. Route booleans through `occt.booleanOp(op, [base], tools, { fuzzyValue: fuzzyToleranceMm, simplifyAngularTolerance: 1e-4 })`.
     7. Track every intermediate `ShapeHandle` in a `try/finally` block and release all intermediates so `getActiveShapeCount() === 0` after teardown.
3. **Extend `packages/kernel/src/document/feature-schema.ts` & `packages/kernel/src/document/document-session.ts`:**
   - Export `BooleanOperationKind = 'new' | 'join' | 'cut' | 'intersect'`, `ExtrudeExtent` (`blind` | `symmetric` | `through`), `RevolveAxis`, `SketchFeatureParams`, `ExtrudeFeatureParams`, `RevolveFeatureParams`, `FeatureKind = 'box' | 'cylinder' | 'sphere' | 'sketch' | 'extrude' | 'revolve'` (keeping `PrimitiveKind = 'box' | 'cylinder' | 'sphere'` intact for M1 UI compatibility).
   - Extend `KindSequenceCounters`, `FeatureNode`, `FeatureInput`, `FeatureUpdatePatch`, and `EvaluatedFeature` with `'sketch'`, `'extrude'`, and `'revolve'`:
     - Evaluated `'sketch'` feature exposes `frame: SketchPlaneFrame`, `solveResult: SketchSolveResult`, `profiles: readonly SketchProfileRegion[]`, `mesh: null`, `volume: 0`, `vertexCount: 0`, `triangleCount: 0`, `boundingBox: null`.
   - Update `DocumentSession` evaluation pipeline:
     - Evaluate features sequentially in tree order using `createDoglegSketchSolver()` + `extractSketchProfiles(solved.entities, profile.loopWeldToleranceMm)`.
     - Propagate upstream signatures (`precisionProfile` + resolved plane frame + upstream sketch/target signatures) into `#bodyCache` so editing an upstream box/sketch deterministically invalidates and rebuilds downstream sketches/extrudes/revolves and releases stale handles.
     - Implement `Extrude` (`blind`, `symmetric`, `through` with target AABB projection + safety pad `max(1.0, 0.05 * span)`) and `Revolve` (`positive`, `negative`, `symmetric` via `rotateShape` by `-0.5 * angleRad` then `revolveShape`).
     - Implement multi-body consumption for `join` / `cut` / `intersect`: consumed target solid features remain in the feature tree for deterministic edit/undo replay, while their superseded pre-boolean bodies are excluded from active rendered `mesh`es, `totalVisibleVolume`, combined `boundingBox`, and `exportStep()` (unless exported explicitly by `featureId`).
     - Keep `ADD_FEATURE`, `UPDATE_FEATURE`, `DELETE_FEATURE`, `TOGGLE_FEATURE_VISIBILITY`, `SET_PRECISION_PROFILE`, `undo()`, `redo()`, and `dispose()` 100% deterministic with `getActiveShapeCount() === 0` after `dispose()`.
4. **Update `packages/kernel/src/index.ts`:**
   - Re-export all new profile extraction, B-Rep kernel, and sketch/extrude/revolve document contracts cleanly (`.js` ESM extensions, `verbatimModuleSyntax`).

### 2. `packages/app` (Minimal Compile-Time Compatibility Shims Only — No New UI)
- **`packages/app/src/ui/dom.ts`:** Add `'extrude'` and `'revolve'` SVG icon entries to `IconName` and `ICON_PATHS` (`'sketch'` already exists).
- **`packages/app/src/ui/state.ts`:** Update `createDraftFromFeature(feature: EvaluatedFeature): PrimitiveDraft | null` to return `null` for `'sketch' | 'extrude' | 'revolve'`, and add clean summary strings for `'sketch'`, `'extrude'`, and `'revolve'` in `formatFeatureSummary(feature)`.
- **`packages/app/src/main.ts`:** Guard `openEditPropertyManager` with `if (draft === null) { return; }`.

### 3. Verification Suites (`packages/kernel/tests/`)
1. **`packages/kernel/tests/sketch-profiles.test.ts`:**
   - T-junction split rectangle -> exact `2` regions, exact sum of areas (`< 1e-9 mm²`).
   - Construction diagonal inside rectangle -> ignored, exact `1` region.
   - Bolt plate (`40 × 30 mm` rect + 2 inner circles `r = 3 mm`) -> exact `1` region with `2` CW holes, exact net area `1200 - 18π` (`< 1e-9 mm²`).
   - Concentric rings (`R = 20`, `r = 10`, inner island `r = 4`) -> exact `2` even-depth regions (`depth 0` annulus with 1 CW hole + `depth 2` inner disk), strict CCW outer (`signedArea > 0`) / CW hole (`signedArea < 0`).
   - Tangent stadium slot (2 parallel lines + 2 tangent arcs) -> exact `1` closed region, analytical area `200 + 25π` (`< 1e-9 mm²`).
2. **`packages/kernel/tests/sketch-brep.test.ts`:**
   - **First test (winding lock):** Planar face with hole via `createPlanarFaceFromProfile` -> assert `isValidShape === true` and `|getSurfaceArea(face) - region.area| < 1e-4 mm²`.
   - **Horology Watch Mainplate (`horology` profile):** `R = 15 mm` circle + 3 jewel holes (`r = 0.5, 0.4, 0.6 mm`), Blind Extrude `1.2 mm` on `XY` -> exact volume `1.2 * π * (225 - 0.25 - 0.16 - 0.36) = 845.327185... mm³` (`< 1e-4 mm³`), `isValidShape === true`.
   - **Machining Tangent Stadium Slot (`machining` profile):** Two `20 mm` parallel lines + two `R = 5 mm` tangent arcs, Symmetric Extrude `10 mm` on `XZ` plane -> exact volume `(200 + 25π) * 10 = 2785.398163... mm³` (`< 1e-3 mm³`), exact Y bounds `[-5, +5]` (`< 1e-4 mm`).
   - **Sketch-on-Planar-Face + Through Cut + Join + `tessellateWithFaces`:** `40 × 30 × 20 mm` box + sketch on top face (`z = 20`, resolved via `PlanarFaceSelector` with outward `shapeOrientation` check) `r = 5 mm` circle -> `Extrude(cut, through)` -> exact volume `24000 - 500π = 22429.203673... mm³` (`< 1e-3 mm³`); verify `tessellateWithFaces` returns valid monotonic `[triStart, triCount, faceIndex]` triples matching `getPlanarFaces` indices; plus a `join` boss test confirming consumed target suppression.
   - **Revolve (`360°` & `180°` + `symmetric`):** `10 × 8 mm` rect at `u ∈ [10, 20]` around `+Z` -> exact `2400π` and `1200π` (`< 1e-3 mm³`).
   - **Parametric Edit + Undo/Redo + STEP AP214/AP242 + Handle Leak Check:** Edit sketch dimension via `UPDATE_FEATURE` -> verify extruded volume updates -> `undo()` / `redo()` -> export STEP (`AP214` and `AP242`) -> `dispose()` -> assert `kernel.getActiveShapeCount() === 0`.
3. **Existing Tests:** All 26 existing Vitest tests (including `boundaries.test.ts`) and 2 existing Playwright E2E tests must pass with zero modifications to existing tolerances.

## Non-Goals (Anti-Scope-Drift)
- Do not build the interactive 2D Sketcher canvas UI, ribbon sketch tools, face-picking mouse interaction, or Extrude/Revolve PropertyManagers in `packages/app` (reserved for **M2.3a** and **M2.3b**).
- Do not add `fillet`, `chamfer`, `shell`, `loft`, or `sweep` (reserved for **M3.1**).
- Do not add external npm runtime dependencies.
- Do not weaken numeric tolerances, skip tests, or refactor unrelated M0/M1/M2.1 modules.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **45–65% context**.
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction.
- If approaching ~70% context before full completion: stop adding code immediately, ensure the branch builds cleanly (or commit WIP clearly labeled `wip(m2.2): checkpoint`), write a complete handoff report to `docs/handoffs/sessions/<YYYY-MM-DD>-m2-2.md`, and stop cleanly.

## Execution & Verification Protocol
1. Create/switch to branch `feat/m2-2-profiles-and-extrude-revolve` from current verified HEAD.
2. Implement cleanly in vertical increments: `profile-extractor.ts` + `sketch-profiles.test.ts` -> `brep-kernel.ts` / `occt-wasm-kernel.ts` + winding lock & `tessellateWithFaces` test -> `feature-schema.ts` / `document-session.ts` + 3 `packages/app` shims -> full `sketch-brep.test.ts`.
3. **Layer 1 Gate:** Run `npm run verify` (`typecheck` 5/5 tsconfigs, Vitest, Vite production build, headless Playwright E2E) and confirm 100% pass with zero skipped tests and `getActiveShapeCount() === 0`.
4. **Layer 2 Note:** Record `Layer 2 Live Browser Playtest: N/A (kernel-primary slice with compile-time compatibility shims only; M1 workbench verified via Playwright E2E)` in the handoff report.
5. **Layer 3 Preflight:** Run `command -v gh && gh auth status` and record exact CI readiness honestly.
6. Invoke `@verifier` (or spawn a read-only `verifier` helper if running inside a swarm) to independently audit `git diff` against `01-sjcad-invariants.md`, `NORTH-STAR.md`, `ADR 005`, and `ADR 009`.
7. Commit verified changes on `feat/m2-2-profiles-and-extrude-revolve`, update `docs/handoffs/CURRENT-STATE.md`, and write `docs/handoffs/sessions/<YYYY-MM-DD>-m2-2.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Contract & Analytical Precision):** `npm run verify` passes 100% (`5/5` tsconfigs, all Vitest suites including `sketch-profiles.test.ts` `< 1e-9 mm²` and `sketch-brep.test.ts` horology `< 1e-4 mm³` / machining `< 1e-3 mm³`, Vite build, Playwright E2E) with zero skipped tests and `getActiveShapeCount() === 0`.
- **Check 2 (Boundary & History Guard):** `@verifier` confirms zero DOM/Three.js imports in `packages/kernel`, locked `addHolesInFace` winding + `shapeOrientation` normal correction + normalized `faceGroups` `[triStart, triCount, faceIndex]` in `occt-wasm-kernel.ts`, deterministic undo/redo across sketch edit -> extrude/revolve/boolean replay, and `packages/app` edits strictly limited to `dom.ts`, `state.ts`, and `main.ts`.
- **Check 3 (Handoff & Honesty Guard):** Session finishes below 70% context with zero compaction, writes `docs/handoffs/sessions/<YYYY-MM-DD>-m2-2.md`, and explicitly documents the verified `occt.addHolesInFace` winding convention, `meshShape` `faceGroups` ordering observation, any OCCT edge cases observed, and honest Layer 2/3 status.
```

---

## Strategic Alignment Brief (Planner Calibration)
- **What Changed & Why:**
  - Promoted `M2.2` directly onto the freshly landed `infra/live-qa-and-ci` (`1315abe`/`c7ef2aa`) + `R5` (`d86ddf6`) base.
  - Folded `R5` §1.1's verified `occt.meshShape()` catch (`faceGroups` emits `[triStart, triCount, faceHash]`, requiring normalization to canonical 0-based `TopExp::MapShapes('face')` `faceIndex`) directly into `M2.2`'s `tessellateWithFaces` contract so `M2.3a` planar-face picking lands cleanly with zero adapter rework.
  - Kept the 3 minimal `packages/app` compile-time exhaustiveness shims (`dom.ts`, `state.ts`, `main.ts`) explicit and bounded.
- **3 Binary Pass/Fail Verification Checks:** Embedded directly in `Definition of Done` above (Contract & Analytical Precision, Boundary & History Guard, Handoff & Honesty Guard).
