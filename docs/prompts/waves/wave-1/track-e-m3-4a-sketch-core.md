# Wave 1 — Track E (`M3.4a-CORE`): Headless Advanced Sketch Entities, Modify Ops & `symmetric`/`collinear` Constraints

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, 3 precision profiles, strict headless kernel separation)
- `docs/decisions/005-sketch-solver.md` (Dogleg/LM solver architecture, SVD/QR diagnostics, precision profiles)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `S-01`, `S-02`, `S-03`, `S-04`, `S-08`, Gap `G-01`)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`
- `packages/kernel/src/sketch/sketch-schema.ts`, `packages/kernel/src/sketch/profile-extractor.ts`
- `packages/kernel/src/sketch/solver/constraints.ts`, `packages/kernel/src/sketch/solver/dogleg-solver.ts`, `packages/kernel/src/sketch/solver/sketch-solver.ts`
- Existing sketch tests: `packages/kernel/tests/sketch-solver.test.ts`, `packages/kernel/tests/sketch-jacobian.test.ts`, `packages/kernel/tests/sketch-profiles.test.ts`, `packages/kernel/tests/bench-group-s.test.ts`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-1-track-e` (inside isolated worktree `../sjcad-wave-1-track-e` or Swarm `workspace: "share"`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/sketch/**` (including `sketch-schema.ts`, new `sketch-modify.ts`, `profile-extractor.ts`, and `solver/**`)
  - `packages/kernel/tests/sketch-m3-4a*.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-e.md`
- **Forbidden Shared Files (do not modify — Coordinator-only or owned by other Wave 1 tracks):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts`, `packages/kernel/src/document/**`, `packages/kernel/src/port/**`, `packages/kernel/src/adapter/**`, `packages/kernel/src/bench/**`
  - `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`
  - Root `package.json`, `package-lock.json`, `scripts/**`

---

## Goal
Based on the architecture and ownership boundaries above, implement the pure headless `M3.4a` sketcher core inside `packages/kernel/src/sketch/` — adding advanced sketch entities (`ellipse`, `slot`, `regularPolygon`), immutable headless sketch modify operations (`offset`, `trim`, `extend`, `mirror`, `linearPattern`, `circularPattern`, `fillet`), and `symmetric` + `collinear` constraints in the Dogleg/LM solver — achieving full headless non-spline `S-02` and `S-03` parity with zero regressions on existing sketch/B-Rep tests and zero `packages/app` edits.

## Technical Specification

1. **Backward-Compatible Sketch Schema Extensions (`sketch-schema.ts` — `S-03`, `G-01`):**
   - Preserve 100% compatibility with existing serialized `SketchData` (`point`, `line`, `circle`, `arc`) and existing 18 constraint types so `document-persistence.test.ts`, `sketch-brep.test.ts`, and `bench-group-s.test.ts` remain green without modifying any document or B-Rep files.
   - Add first-class entity support & immutable builders:
     - **`SketchEllipseEntity` (`kind: 'ellipse'`):** `centerPointId`, `majorRadius`, `minorRadius`, `rotationRad`, `construction`.
     - **Slot & Regular Polygon Generators (`sketch-modify.ts`):** Construct parametric **straight/arc slots** (two parallel lines + two tangent semicircles with coincident/tangent/equal constraints) and **regular polygons** (`N >= 3`, inscribed or circumscribed, with equal-length + construction-circle constraints) out of canonical constrained primitives so DCEL profile detection and downstream Extrude/Revolve work seamlessly out of the box!
   - Update `profile-extractor.ts` cleanly if needed so closed `ellipse` loops (discretized within `PRECISION_PROFILES[profile].curveApproxToleranceMm` for Green's theorem area / DCEL containment) and slot/polygon loops extract deterministically.

2. **Two New Dogleg/LM Solver Constraints (`solver/constraints.ts`, `solver/dogleg-solver.ts` — `S-02`):**
   - **`symmetric` (`kind: 'symmetric'`):** Constrains two sketch points `(p1, p2)` to be mirror-symmetric across a mirror `line` entity `(a, b)` via 2 smooth residual equations:
     1. Midpoint `(p1 + p2)/2` lies on mirror line `a -> b`: `((m - a) × u) = 0` (where `u = (b - a) / |b - a|`),
     2. Vector `(p2 - p1)` is perpendicular to mirror line direction `u`: `((p2 - p1) · u) = 0`.
   - **`collinear` (`kind: 'collinear'`):** Constrains two line entities `L1(a1, b1)` and `L2(a2, b2)` to lie on the same infinite line via 2 smooth residual equations:
     1. Signed perpendicular distance of `a2` to line `L1` equals `0`,
     2. Signed perpendicular distance of `b2` to line `L1` equals `0` (normalized by `|b1 - a1|` to stay scale-invariant across `horology`/`machining`/`leather`).
   - Supply exact **analytic Jacobians** verified against central finite differences (`<= 1e-7` max mismatch, mirroring `sketch-jacobian.test.ts`), and ensure SVD/QR redundant & minimal-conflict diagnostics (`S-04`) classify redundant/conflicting `symmetric` and `collinear` constraints accurately.

3. **Pure Immutable Headless Sketch Modify Operations (`sketch-modify.ts` — `S-03`, `G-01`):**
   All operations accept `(sketch: SketchData, params)` and return a brand-new immutable `{ sketch: SketchData; createdEntityIds: readonly SketchEntityId[]; createdConstraintIds: readonly SketchConstraintId[]; warnings: readonly string[] }` (100% deterministic IDs, never mutating input `SketchData`, enabling clean atomic undo/redo in future UI integration):
   - **`offsetSketchEntities`:** Signed perpendicular offset of line/arc/circle chains with clean line-line miter intersection joins and zero-radius/collapse validation.
   - **`trimSketchEntity`:** Intersect target line/arc/circle against all other non-construction sketch entities, split at exact analytical intersection points (`line-line`, `line-circle`, `circle-circle`), and remove only the segment containing the pick point.
   - **`extendSketchEntity`:** Extend a line or arc endpoint cleanly to the nearest analytical boundary intersection along its forward tangent/curve; return a structured warning (no-op) if no boundary exists.
   - **`mirrorSketchEntities`:** Mirror selected entities across a mirror line and automatically attach `symmetric` constraints between source and mirrored points (optional `constrainSymmetric: true` default).
   - **`linearPatternSketchEntities` & `circularPatternSketchEntities`:** Generate `count` deterministic translated/rotated copies (avoiding duplicate overlapping points at coincidence tolerance).
   - **`filletSketchCorner`:** Replace the sharp vertex shared by two non-collinear lines with a tangent circular arc of radius `R` + trimmed endpoints + `tangent` & `radius` constraints; reject radii exceeding either adjacent segment length with a typed diagnostic error (never corrupting the sketch).

## Non-Goals
- Do not implement NURBS splines or `G2` constraints (scheduled for `M4.1`).
- Do not edit `packages/app/**`, `packages/kernel/src/document/**`, `packages/kernel/src/port/**`, `packages/kernel/src/adapter/**`, `packages/kernel/src/index.ts`, or `packages/kernel/tests/bench-group-s.test.ts`.
- Do not implement 3D-edge `project` or font-outline `sketchText` B-Rep/font-loading hooks in this core track (keep this track 100% pure 2D headless math inside `packages/kernel/src/sketch/`).

## Verification Protocol
- Name ADR `011` Vitest tests in `packages/kernel/tests/sketch-m3-4a.test.ts` starting with `S-02` and `S-03`, plus analytic-vs-numeric Jacobian tests for `symmetric` and `collinear` and round-trip DCEL profile tests for `ellipse`, `slot`, and `regularPolygon`.
- Run:
  ```bash
  npm run typecheck
  npm run test:unit
  npm run build
  npm run check:bundle
  ```
- Confirm `git diff --name-only main..HEAD` touches **only** your Owned Allowlist.
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-1-track-e`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-e.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run test:unit && npm run check:bundle` pass with `0` failures/skips, verifying `S-02` (`symmetric` & `collinear` converge to `<= 1e-6 mm` on `horology`/`machining` with analytic Jacobian finite-difference error `<= 1e-7`) and `S-03` (`ellipse`, `slot`, `regularPolygon`, `offset`, `trim`, `extend`, `mirror`, `linearPattern`, `circularPattern`, `fillet` all produce valid, closed-profile-compatible immutable `SketchData`).
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** All existing tests (`sketch-solver.test.ts`, `sketch-jacobian.test.ts`, `sketch-profiles.test.ts`, `bench-group-s.test.ts`, `boundaries.test.ts`) pass with `0` regressions, input `SketchData` is never mutated by any modify op, and `git diff --name-only main..HEAD` touches zero Forbidden Shared Files.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Requesting a sketch fillet radius larger than an adjacent segment length, trimming/extending with zero intersections, or adding a conflicting `symmetric`/`collinear` constraint produces an explicit typed error or minimal-conflict diagnostic without mutating or corrupting the sketch.
