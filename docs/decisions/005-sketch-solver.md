# ADR 005: 2D Parametric Constraint Solver, Unified Precision Profiles & Sketch-to-BRep Architecture

- **Status:** Accepted
- **Date:** 2026-11-22
- **Milestone:** Milestone 2 — 2D Parametric Sketcher, Constraint Solver & Profile Extrusion (`M2.1`–`M2.3`)
- **Depends On:**
  - [ADR 001: WASM B-Rep CAD Kernel Selection](./001-kernel-selection.md)
  - [ADR 002: Monorepo Tooling, App Stack, Worker Seam & Test Gates](./002-app-stack.md)
  - [ADR 003: Hybrid Workbench UI, Z-Up Coordinate Convention & Multi-Primitive Feature Tree](./003-workbench-ui.md)
  - [ADR 004: Autonomous Build Workflow, Precision Profiles & Multi-Domain Architecture](./004-autonomous-workflow-and-domain-architecture.md)
- **Grounded In:** [R1-sketch-solver-and-brep.md](../research/R1-sketch-solver-and-brep.md), cross-checked with `R2`, `R3`, and `R4` against installed `occt-wasm` (`^5.17.2` / `5.18.1`).

---

## Context

Milestone 2 introduces SJ Cad's parametric 2D sketching and sketch-driven 3D solid modeling (`Extrude` and `Revolve`) across all three North Star verticals (`horology` `1e-4 / 1e-6 mm`, `machining` `1e-3 / 1e-5 mm`, and `leather` `5e-2 / 1e-4 mm`). Before coding `M2.1`, four foundational contracts must be locked cleanly so `packages/kernel` stays 100% headless, license-clean, leak-free, and rewrite-free through Milestones 3–7:

1. **2D Geometric Constraint Solver Engine** (`solvespace`/`libslvs` WASM vs. `@salusoft89/planegcs` WASM vs. pure TypeScript).
2. **Unified `PrecisionProfile` & `DisplayUnit` Contract** reconciled across R1–R4.
3. **2D Sketch Entity, Constraint, and Drag-Stability Parameterization**.
4. **Planar Closed-Loop Profile Extraction & Verified `occt-wasm` Sketch-to-BRep Pipeline**.

---

## Decisions

### 1. Headless Pure-TypeScript 2D Constraint Solver Behind `SketchSolver` Port
- Implement SJ Cad's primary 2D geometric constraint solver natively in headless strict TypeScript (`packages/kernel/src/sketch/solver/`) behind a swappable `SketchSolver` port interface.
- **Core Algorithm:**
  - **Connected-component BFS partitioning** so independent sketch islands solve and diagnose independently.
  - **Scale-normalized Euclidean `mm` residuals** (`L_char = clamp(bboxDiag, 0.05, 1000.0)`) so `horology` (`0.05 mm` watch gears) and `leather` (`1000 mm` hide panels) have identical $O(1)$ Jacobian conditioning.
  - **Trust-Region Powell Dogleg** with **One-Sided Jacobi SVD minimum-norm Gauss-Newton step** (`Float64Array`) + **column-scaled adaptive Levenberg-Marquardt (LM) fallback**, stopping internally at `solverInternalStopMm = solverToleranceMm / 100` (`1e-8 mm` for `horology`).
  - **Rank-Revealing Diagnostics:** SVD numerical rank (`dof = n - rank`), right-nullspace $V_0$ per-point under-constrained attribution (`underConstrainedPointIds`), left-nullspace $U_0$ minimal conflict isolation (`conflictingConstraintIds`), and **Column-Pivoted Householder QR on $J^T$** (pinning internal arc rows first) for exact `redundantConstraintIds`.
  - **Interactive Dragging:** Step-subdivided nullspace predictor ($\delta_{\text{tan}} = V_0 V_0^T \delta_{\text{step}}$) + minimum-norm Dogleg corrector for branch-stable, conflict-free 60 FPS vertex dragging.
- **Why Rejected Alternatives Were Not Chosen:**
  - `solvespace` / `libslvs` WASM: **Disqualified** by strong copyleft **GNU GPL-3.0-or-later** licensing and lack of any maintained official npm WASM package.
  - `@salusoft89/planegcs` (`LGPL-2.1-or-later`): **Deferred** as an optional M4+ adapter behind `SketchSolver` if spline-heavy sketches exceed ~400 coupled parameters in one component. Avoiding a second WASM binary in M2 keeps startup instant (`0 ms`), bundle overhead ~6–8 KB Brotli, WASM leak surface at zero, and horology numerical conditioning fully transparent.

### 2. Unified Canonical Millimeter `PrecisionProfile` & Presentational `DisplayUnit` (Reconciled Across R1–R4)
- Standardize **one** `PrecisionProfile` contract in `packages/kernel/src/precision/precision-profile.ts` using explicit `*Mm` / `*Rad` suffixes and adding `readonly precisionProfile: PrecisionProfileId` (default `'machining'`) to `DocumentState` with a deterministic `{ type: 'SET_PRECISION_PROFILE'; profile: PrecisionProfileId }` command in `DocumentSession`:

| Profile (`PrecisionProfileId`) | `brepToleranceMm` | `solverToleranceMm` | `solverInternalStopMm` | `booleanFuzzyToleranceMm` | `wireHealingToleranceMm` | `loopWeldToleranceMm` | `minFeatureSizeMm` | `unrollMaxEdgeErrorMm` | Default Tessellation (`linearDeflectionMm` / `angularDeflectionRad`) | Display (`defaultDisplayUnit` / `defaultDisplayDecimals`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`horology`** | `1e-4` | `1e-6` | `1e-8` | `1e-5` | `1e-5` | `1e-5` | `1e-3` | `5e-3` | `5e-4 mm` / `0.15 rad` | `'mm'` / `4` |
| **`machining`** | `1e-3` | `1e-5` | `1e-7` | `1e-4` | `1e-4` | `1e-4` | `1e-2` | `2e-2` | `1e-2 mm` / `0.25 rad` | `'mm'` / `3` |
| **`leather`** | `5e-2` | `1e-4` | `1e-6` | `1e-3` | `1e-3` | `5e-3` | `5e-2` | `5e-2` | `5e-2 mm` / `0.35 rad` | `'mm'` / `2` |

- **Critical Reconciliations Applied from R3:**
  - `horology` `defaultTessellation.linearDeflectionMm` is locked to **`5e-4 mm`** (not `0.005 mm` or OCCT's `0.1 mm` default) so `m = 0.05 mm` watch-gear teeth (`~0.015–0.020 mm` tips) tessellate accurately without collapsing.
  - `horology` `booleanFuzzyToleranceMm` is locked to **`1e-5 mm`** (`10×` tighter than `brepToleranceMm`) for modeling booleans, and **`0`** for exact interference `Common` checks.
- **UI Unit Switching (`DisplayUnit = 'mm' | 'um' | 'in'`):** Purely presentational conversion helpers (`fromCanonicalMm`, `toCanonicalMm`, `formatLength`) never alter canonical IEEE-754 `mm` storage.

### 3. Sketch Entity Parameterization & Non-Degenerate Constraints
- Canonical entities (`SketchEntity`): `point`, `line` (referencing 2 `SketchPointId`s), `circle` (`centerPointId` + `radius`), and `arc` (`centerPointId`, `startPointId`, `endPointId`, explicit `radius`, `ccw: boolean`, plus 2 automatic internal Euclidean radial equations yielding exact 5 DOFs with zero angle wraparound). Rectangles decompose into 4 shared points + 4 lines + H/V constraints via a macro helper.
- Every constraint supports `driving: boolean`; non-driving reference dimensions are excluded from the Jacobian and evaluated post-solve into `drivenValues`.
- **Shared-Endpoint Tangency Rule:** When a `tangent` constraint connects a line and an arc (or two arcs) sharing an endpoint $P$, formulate it using first-order non-degenerate perpendicularity ($(P - C) \perp u$) or collinearity ($(C_1 - P) \parallel (C_2 - P)$) rather than quadratic distance-to-center, preventing Jacobian rank drops at exact tangency.
- **Post-Solve Coincident Snapping:** Converged `Coincident` point clusters are snapped to their arithmetic mean so downstream loop extraction and OCCT wires share bit-identical vertex coordinates.

### 4. DCEL Half-Edge Profile Extraction & Verified `occt-wasm` Sketch-to-BRep Pipeline (`M2.2`)
- **Profile Extraction:** Filter out `construction: true` entities, split exact Line/Arc/Circle intersections (T-junctions), prune degree-`<2` dangling edges, sort outgoing half-edges CCW by `(tangentAngle, signedCurvature)` (resolving tangent junctions cleanly), walk minimal cycles, compute exact Green's-theorem analytical signed areas, and build a containment forest pairing CCW outer loops with CW direct inner hole loops.
- **Z-Up Origin Plane Frames (aligned with ADR 003):**
  - `XY` (Top): `x=[1,0,0]`, `y=[0,1,0]`, `n=[0,0,1]`
  - `XZ` (Front): `x=[1,0,0]`, `y=[0,0,1]`, `n=[0,-1,0]`
  - `YZ` (Right): `x=[0,1,0]`, `y=[0,0,1]`, `n=[1,0,0]`
- **Verified `occt-wasm` (`^5.17.2` / `5.18.1`) Adapter Safety Rules:**
  1. Convert SJ Cad `Vec3` tuples (`readonly [number, number, number]`) to/from `occt-wasm` `{ x, y, z }` strictly inside `packages/kernel/src/adapter/occt-wasm-kernel.ts`.
  2. For planar face attachment, **always check `occt.shapeOrientation(face)`** and negate `surfaceData(face).normal` when `'reversed'` (because `surfaceData` ignores face orientation).
  3. Build circular arcs using **`occt.makeArcEdge(start, mid, end)`** (splitting arcs with `|sweep| > 1.5π` into two equal sub-arcs) rather than `makeCircleArc` (which lacks `xDir` on arbitrary planes).
  4. Build planar faces via `makeWire` -> `healWire(..., profile.wireHealingToleranceMm)` -> `makeFace` -> `addHolesInFace` (verify hole wire orientation in the first M2.2 unit test and lock permanently).
  5. Route `join`/`cut`/`intersect` booleans through `occt.booleanOp(op, [base], tools, { fuzzyValue: profile.booleanFuzzyToleranceMm, simplifyAngularTolerance: 1e-4 })`.
  6. Release all intermediate `ShapeHandle`s in `finally` blocks (`getActiveShapeCount() === 0` after teardown).

---

## Consequences
- **Positive:** Zero new WASM binaries or copyleft dependencies in Milestone 2; unified `PrecisionProfile` prevents any rewrite across horology, leathercraft, assemblies, and CAM; analytical Jacobians and SVD/QR diagnostics give SolidWorks/Fusion-grade DOF and under-constrained feedback.
- **Trade-offs & Spikes:** Dense `O(n^3)` Jacobi SVD in JS is fast (`< 2 ms`) up to ~150 coupled parameters per connected component; if M4+ spline sketches exceed ~400 coupled parameters in a single component, `@salusoft89/planegcs` plugs in cleanly behind `SketchSolver`. `occt.addHolesInFace` wire-winding expectation is verified in the first M2.2 unit test.
