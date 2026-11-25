# Session Handoff Report — `2026-11-25-wave-1-track-e`

- **Slice ID & Branch:** `M3.4a-CORE` / Wave 1 Track E (`feat/wave-1-track-e`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `42%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit (Code):** `bf9dafa` (`feat(kernel): implement M3.4a-CORE advanced sketch entities, modify ops, and symmetric/collinear constraints`)
- **Base `main` Commit:** `7c8f811`
- **North Star Alignment Check:** `PASS` (canonical IEEE-754 `mm`, all 3 precision profiles `horology`/`machining`/`leather`, 100% headless pure-TS in `packages/kernel/src/sketch/`, zero DOM/Three.js/WebGL/WASM imports, `PERF-1a` `S-05` sparse solver fast path 100% preserved)

## 1. Completed Deliverables
All edits stay strictly inside Wave 1 Track E's Disjoint File Ownership Allowlist (`packages/kernel/src/sketch/**`, `packages/kernel/tests/sketch-m3-4a*.test.ts`, `docs/handoffs/sessions/2026-11-25-wave-1-track-e.md`):

- **`packages/kernel/src/sketch/sketch-schema.ts`:**
  - Added first-class `SketchEllipseEntity` (`kind: 'ellipse'`, `centerPointId`, `majorRadius`, `minorRadius`, `rotationRad`, `construction`) and immutable primitive builder `createEllipseSketchPrimitives(...)`.
  - Added `SketchSymmetricConstraint` (`kind: 'symmetric'`, `pointAId`, `pointBId`, `mirrorLineId`) and `SketchCollinearConstraint` (`kind: 'collinear'`, `lineAId`, `lineBId`).
  - Introduced backward-compatible superset unions `ExtendedSketchEntity`, `ExtendedSketchConstraint`, `ExtendedSketchData`, and generic defaulted `SketchData<TEntity = SketchEntity, TConstraint = SketchConstraint>` so all 5 existing exhaustive `switch` statements in forbidden Wave 1 files (`feature-schema.ts`, `sketch-overlay.ts`, `sketch-session.ts`) compile with zero regressions and zero edits outside Track E.
- **`packages/kernel/src/sketch/profile-extractor.ts`:**
  - Extended `extractSketchProfiles(entities, toleranceMm, options?)` with `ExtractSketchProfilesOptions.curveApproxToleranceMm` and exact sagitta-bounded closed-ellipse discretization (`<= curveApproxToleranceMm`, chord-length guarded against `VertexWelder` collapse) plus AABB pairwise intersection culling. Supports standalone ellipses, rotated ellipses, and ellipse holes/islands inside DCEL containment trees.
- **`packages/kernel/src/sketch/solver/sketch-solver.ts`, `constraints.ts`, `dogleg-solver.ts`:**
  - Generalized `SketchSolver.solve<TEntity>` and `SketchSolveResult<TEntity>` with default `TEntity = SketchEntity`.
  - Implemented `symmetric` (2 smooth canonical-mm equations: midpoint-on-line `(M - A) × u_hat = 0` and perpendicularity `(P2 - P1) · u_hat = 0`) and `collinear` (2 smooth scale-invariant signed-distance equations via `evalPointOnLine`) with exact analytical Jacobians (`< 1e-7` central finite-difference error at both `0.1 mm` horology and `100 mm` machining scales).
  - Added `SketchEllipseEntity` validation, bounding-box characteristic scaling, `concentric` center support, and immutable materialization in `dogleg-solver.ts`.
  - Preserved `packages/kernel/src/sketch/solver/sparse-linear-algebra.ts` (0 lines changed) and the `PERF-1a` (`S-05`) sparse normal-equations + Chord-Newton drag fast path (`nc >= 24`) intact, verified with both 40-var full-rank solve and 28-var interactive drag solve containing `symmetric` + `collinear`.
- **`packages/kernel/src/sketch/sketch-modify.ts` (new):**
  - Exported typed `SketchModifyError` (`INVALID_PARAMETER`, `ENTITY_NOT_FOUND`, `UNSUPPORTED_ENTITY`, `DEGENERATE_GEOMETRY`, `FILLET_RADIUS_TOO_LARGE`, `COLLINEAR_CORNER`, `NO_SHARED_CORNER`, `OFFSET_COLLAPSE`) and standard immutable `SketchModifyResult`.
  - Exported parametric zero-redundancy generators: `createStraightSlotPrimitives`, `createArcSlotPrimitives`, `createRegularPolygonPrimitives` (`inscribed` / `circumscribed`, `N >= 3`), plus immutable sketch-append wrappers (`addStraightSlotToSketch`, `addArcSlotToSketch`, `addRegularPolygonToSketch`, `addEllipseToSketch`).
  - Exported pure immutable headless modify operations: `offsetSketchEntities`, `trimSketchEntity`, `extendSketchEntity`, `mirrorSketchEntities`, `linearPatternSketchEntities`, `circularPatternSketchEntities`, and `filletSketchCorner`.
- **`packages/kernel/tests/sketch-m3-4a.test.ts` (new, 17 tests):**
  - ADR 011 `S-02` and `S-03` tests covering analytic-vs-numeric Jacobians (`< 1e-7`), `horology`/`machining`/`leather` convergence (`<= 1e-6 mm`), sparse fast-path solving and interactive dragging (`nc >= 24`), `S-04` SVD/QR redundant & conflicting diagnostics, DCEL profile round-trips (`ellipse`, straight/arc `slot`, inscribed/circumscribed `regularPolygon`), strict input immutability, and all failure/edge traps.

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Layer 1 (Headless Verification Gates — Verified on `bf9dafa`):**
  - `typecheck` (`7/7` workspace packages, all `17` tsconfigs incl. `@sjcad/app` `tsconfig.{json,worker,test,e2e,handson}.json`): **PASS** (`0` errors)
  - `eslint . --max-warnings=0`: **PASS** (`0` errors, `0` warnings)
  - `vitest run` (`7/7` workspace packages): **PASS** (**`344` passed**, `0` failed, `0` skipped across `47` test files: `203` in `@sjcad/kernel` [33 files incl. `17/17` `sketch-m3-4a.test.ts`, `5/5` `boundaries.test.ts`, `3/3` `bench-group-s.test.ts`, `6/6` `sparse-linear-algebra.test.ts`], `3` each in `@sjcad/interchange`/`@sjcad/leather`/`@sjcad/horology`/`@sjcad/assembly`/`@sjcad/cam`, and `126` in `@sjcad/app`)
  - `vite build` (`@sjcad/app`): **PASS** (`✓ built in 3.04s`)
  - `check:bundle` (`P-18` static Brotli `q=11`): **PASS** (`263,318 B` JS `0.263 MB` / `500,000 B` limit; `4,738,664 B` WASM `4.739 MB` / `5,000,000 B` limit; combined `5,001,982 B`)
  - `git diff --name-only main..HEAD`: **PASS** (8 files total including this handoff report; 100% inside Track E Owned Allowlist; `0` Forbidden Shared Files touched)
- **Layer 2 (Live Browser Playtest):** `N/A (kernel-only headless Wave 1 track; zero packages/app/** edits)`
- **Layer 3 (GitHub Actions CI):** Deferred to Coordinator PR creation & merge per ADR 012 Wave 1 protocol (local commits on `feat/wave-1-track-e`, not pushed).

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADRs Referenced:** `docs/decisions/005-sketch-solver.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/012-multi-team-wave-architecture.md`.
- **Exhaustive Switch Compatibility (Important Note for Coordinator Wave-1 Close & `M3.4b` UI Integration):**
  - Five existing `switch` statements outside Track E's allowlist are exhaustive over the M2 `SketchEntity` (4 kinds) and `SketchConstraint` (18 kinds) unions:
    1. `packages/kernel/src/document/feature-schema.ts:1135` (`cloneSketchEntity`)
    2. `packages/app/src/sketch/sketch-overlay.ts:102` (`constraintGlyphText`)
    3. `packages/app/src/sketch/sketch-overlay.ts:168` (`constraintReferencedEntities`)
    4. `packages/app/src/sketch/sketch-overlay.ts:851` (`#resolveEntityConstraintState`)
    5. `packages/app/src/sketch/sketch-session.ts:229` (`constraintReferencesAny`)
  - By introducing `ExtendedSketchEntity` / `ExtendedSketchConstraint` / `ExtendedSketchData` and defaulting `SketchData<TEntity = SketchEntity, TConstraint = SketchConstraint>` and `SketchSolveResult<TEntity = SketchEntity>`, Track E maintains 100% strict typecheck compatibility across all 7 packages without touching any forbidden files. Once `M3.4b` adds `'ellipse'`, `'symmetric'`, and `'collinear'` cases to those 5 switches (plus `occt-wasm-kernel.ts` if direct spline/ellipse edges are added), `SketchEntity` and `SketchConstraint` can be unified directly with `ExtendedSketchEntity` and `ExtendedSketchConstraint`.
- **Arc Slot DOF Zero-Redundancy Discovery:** A curved arc slot with 4 concentric/tangent arcs (18 vars, 8 internal radial equations + 4 shared-endpoint tangents = 12 equations -> 6 exact free DOFs) already implies equal cap radii `r1 = r2 = (R_out - R_in)/2` and equal centerline radius `Rc = (R_out + R_in)/2`. Removing redundant `equal` / centerline-arc equations yields exact full-rank solving (`redundantConstraintIds = []`) verified by SVD/QR.

## 4. Remaining Work
None — Track E (`M3.4a-CORE`) is 100% complete and ready for `@verifier` audit and Coordinator merge.

## 5. Recommendations for `@planner` / Wave-1 Close Coordinator
1. In `chore/wave-1-close`, wire `packages/kernel/src/index.ts` re-exports for `sketch-modify.ts` (`SketchModifyError`, `SketchModifyResult`, slot/polygon/ellipse builders, and all 7 modify ops), `SketchEllipseEntity`, `SketchSymmetricConstraint`, `SketchCollinearConstraint`, `ExtendedSketchEntity`, `ExtendedSketchConstraint`, `ExtendedSketchData`, `createEllipseSketchPrimitives`, and `ExtractSketchProfilesOptions`.
2. In `M3.4b` (UI + Document wiring), add `'ellipse'`, `'symmetric'`, and `'collinear'` handling to the 5 switches catalogued in §3 above, expose Sketch Ribbon modify tools (`Offset`, `Trim`, `Extend`, `Mirror`, `Linear/Circular Pattern`, `Sketch Fillet`, `Slot`, `Polygon`, `Ellipse`), and unify `SketchEntity`/`SketchConstraint` with `ExtendedSketchEntity`/`ExtendedSketchConstraint`.
