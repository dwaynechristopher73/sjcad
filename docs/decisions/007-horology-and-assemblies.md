# ADR 007: Horology Micron Precision, Gear Math & Industrial Assembly Architecture

- **Status:** Accepted (Architecture Baseline for Milestones 5 & 6; Precision Plumbing Active in M2.1)
- **Date:** 2026-11-22
- **Milestone:** Milestone 5 (Assemblies & Industrial Machinery) & Milestone 6 (Horology Workbench)
- **Depends On:** [ADR 001](./001-kernel-selection.md), [ADR 004](./004-autonomous-workflow-and-domain-architecture.md), [ADR 005](./005-sketch-solver.md)
- **Grounded In:** [R3-horology-and-assemblies.md](../research/R3-horology-and-assemblies.md), audited directly against `occt-wasm@5.18.1`.

---

## Decisions

1. **Canonical `mm` Kernel with Explicit `PrecisionProfile` Plumbing (Active in M2.1):**
   - Keep `1 kernel unit = 1 mm` (never micron-scaled or meter-scaled B-Rep). OCCT's `Precision::Confusion() = 1e-7 mm (0.1 nm)` gives `1,000×` headroom below `horology` (`1e-4 mm`) and `150,000×` below `m = 0.05 mm` watch-gear tip widths.
   - Plumb `PrecisionProfile` (locked in ADR 005) explicitly into `tessellate()` (`5e-4 mm` linear deflection for `horology`, preventing OCCT's `0.1 mm` default from erasing micro gear teeth), `booleanOp(..., { fuzzyValue })` (`1e-5 mm` horology; `0` for interference `Common`), `healWire`/`sew`, and curve fitting.

2. **Pure Headless TS Gear & Horology Generators Driving Direct Closed-Wire OCCT Extrusion (`M6.1`):**
   - Implement **NIHS-20-02 (EVS)** epicycloidal watch wheels & pinions (supporting both circular-arc ogive and true theoretical epicycloidal BSpline flanks down to `m = 0.05 mm`) and **ISO 53 / DIN 867** involute gears (spur, helical, internal with profile shift `x`, Newton-Raphson operating pressure angle $\alpha_w$, and contact ratio $\varepsilon_\alpha$) in `packages/kernel/src/gears/` and `packages/kernel/src/horology/`.
   - Construct every gear as **one exact closed planar OCCT `Wire`** with bit-identical shared vertices (3-point `makeArcEdge`, `makeLineEdge`, `interpolatePointsWithTangents`) -> `healWire` -> `makeFace` -> `addHolesInFace` (bore/spokes) -> `extrude` (or helical multi-section `loft`). Never boolean-fuse `Z` individual tooth solids.

3. **Custom Headless TypeScript `SE(3)` Lie-Algebra Mate & Kinematic Solver (`M5.2` / `M6.3`):**
   - **Reject `slvs` (SolveSpace WASM)** due to **GNU GPL-3.0** copyleft incompatibility and lack of native cam-follower spline mates. Reject impulse physics engines (`rapier3d`/`bullet`) due to `~1e-2 mm` constraint drift.
   - Implement a zero-dependency headless TS **grounded spanning-tree algebraic + damped `SE(3)` Lie-algebra Levenberg-Marquardt** solver (`packages/kernel/src/assembly/`) handling all 11 mate types (`coincident`, `concentric`, `distance`, `angle`, `parallel`, `perpendicular`, `revolute`, `slider`, `cylindrical`, `gear_ratio`, `cam_follower`) to `1e-6 mm` (`horology`) with SVD/QR DOF diagnostics and warm-started time-stepped kinematic sweeps.

4. **Assembly DAG, Parallel-Axis Mass Properties, Tolerance Stacks & Arena-Scoped Exact Interference (`M5.1`–`M6.3`):**
   - Model assemblies as an immutable `AssemblyDocument` DAG (`PartDefinition` + `ComponentInstance` with `RigidTransform`), instanced in OCCT via O(1) topology-sharing `located()`, with BOM extraction and exact parallel-axis mass/CoM/inertia rollups from `getVolume` + `getCenterOfMass` + `getInertia`.
   - Implement a deterministic **Tolerance Stack-Up Engine** covering 1D/3D linear Worst-Case, RSS / modified RSS (`k = 1.5`), `Cp`/`Cpk`, **ISO 286** limits/fits (`IT5`–`IT18`, `H7/g6`, `H7/f7`, `H7/p6`), and horological jewel press-fit, pivot sideshake, and arbor endshake checks.
   - Run exact B-Rep interference checks via AABB broad-phase -> `located()` -> `distanceBetween()` -> `booleanOp(Common, ..., { fuzzyValue: 0 })` inside `checkpoint()`/`releaseSince()` (`getActiveShapeCount() === 0`).

## Registered Pre-Milestone Spikes (`Unverified — needs spike`)
- **M5.1 Spikes:** (1) Verify `XCAFDocument.addChild` Euler `(rx, ry, rz)` rotation convention via `getLocation()` round-trip; (2) verify `booleanOp(Common)` precision and immutability on `located()` shapes.
- **M6.1 / M6.2 Spikes:** (1) Cross-check full NIHS-20-02 $(Z_w, Z_p)$ lookup matrix against official SNV NIHS-20-02 / Berner sheets before freezing presets; (2) confirm Seitz/NIHS-92-11 per-diameter jewel press-fit table; (3) benchmark helical gear `loft` vs `sweepFull` at `m = 0.05–0.5 mm`.
